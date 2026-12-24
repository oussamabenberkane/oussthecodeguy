"""Cuts the hero photo into the two layers its parallax moves apart.

    python scripts/hero/layers.py

Reads public/ouss-office.png and writes, in the same 1672x941 frame:
  public/hero/person.webp  Oussama and the chair, on transparent
  public/hero/room.webp    the room with both painted out

The outlines below were drawn for that one photo. Needs opencv-python, numpy
and Pillow.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / "public"
OUT = PUBLIC / "hero"


def shape(*points):
    return np.array(points, np.int32)


# Everything outside is certainly room.
OUTER = shape(
    (1125, 50), (1240, 42), (1400, 75), (1460, 160), (1465, 250), (1435, 340), (1425, 440), (1462, 470),
    (1472, 560), (1540, 570), (1620, 650), (1671, 720), (1671, 940), (740, 940), (752, 820), (790, 700),
    (838, 625), (838, 478), (852, 460), (884, 449), (1100, 446), (1070, 330), (1030, 280), (1050, 190), (1065, 120),
)
# Everything inside these is certainly person or chair.
INNER = [
    shape(
        (1140, 130), (1200, 100), (1330, 100), (1390, 150), (1405, 220), (1390, 300), (1355, 390), (1330, 440),
        (1330, 500), (1440, 545), (1520, 590), (1600, 680), (1660, 780), (1665, 940), (790, 940), (800, 830),
        (850, 680), (900, 610), (1000, 560), (1100, 500), (1130, 470), (1130, 400), (1090, 320), (1100, 200),
    ),
    shape((845, 484), (850, 470), (862, 459), (885, 452), (1130, 449), (1130, 480), (1000, 540), (880, 640), (846, 640), (841, 560)),
    shape((1325, 456), (1400, 456), (1425, 463), (1443, 482), (1453, 510), (1457, 546), (1330, 520)),
]

# Where the wall ends and the curtain begins, behind the head.
CURTAIN = 1345


def hard_mask(photo):
    mask = np.full(photo.shape[:2], cv2.GC_BGD, np.uint8)
    cv2.fillPoly(mask, [OUTER], cv2.GC_PR_BGD)
    for area in INNER:
        cv2.fillPoly(mask, [area], cv2.GC_FGD)
    near = cv2.dilate((mask == cv2.GC_FGD).astype(np.uint8), np.ones((25, 25)))
    mask[(near > 0) & (mask == cv2.GC_PR_BGD)] = cv2.GC_PR_FGD
    cv2.grabCut(photo, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    solid = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    _, labels, stats, _ = cv2.connectedComponentsWithStats(solid)
    solid = (labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(1 - solid)
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] < 400:
            solid[labels == i] = 1
    return solid


def soft_mask(photo, solid, radius=9, eps=2e-4):
    """Colour guided filter: lets the edge follow single hairs."""
    guide, target = photo.astype(np.float64) / 255, solid.astype(np.float64)

    def box(x):
        return cv2.blur(x, (2 * radius + 1, 2 * radius + 1))

    mean, mean_target = box(guide), box(target)
    cov = box(guide * target[..., None]) - mean * mean_target[..., None]
    var = np.empty((*target.shape, 3, 3))
    for i in range(3):
        for j in range(3):
            var[..., i, j] = box(guide[..., i] * guide[..., j]) - mean[..., i] * mean[..., j]
    slope = np.linalg.solve(var + eps * np.eye(3), cov[..., None])[..., 0]
    offset = mean_target - (slope * mean).sum(-1)
    alpha = (box(slope) * guide).sum(-1) + box(offset)
    return np.clip((alpha - 0.12) / 0.76, 0, 1)


def empty_room(photo, alpha):
    """Only a few pixels around the outline ever show, so a smooth fill is enough."""
    h, w = alpha.shape
    covered = (alpha > 0.02).astype(np.uint8)
    hole = cv2.dilate(covered, np.ones((13, 13)))
    # Loose hairs reach further than the body does.
    for reach, side in ((57, slice(0, 1400)), (47, slice(1400, w))):
        wide = cv2.dilate(covered, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (reach, reach)))
        hole[:445, side] = np.maximum(hole[:445, side], wide[:445, side])
    small = cv2.resize(photo, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    small_hole = cv2.dilate(cv2.resize(hole, (w // 4, h // 4), interpolation=cv2.INTER_NEAREST), np.ones((3, 3)))
    fill = cv2.GaussianBlur(cv2.inpaint(small, small_hole, 9, cv2.INPAINT_TELEA), (0, 0), 2.5)
    fill = cv2.resize(fill, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float64)
    # The curtain hangs in vertical folds: carry each one down from above the head.
    for x in range(CURTAIN, w):
        rows = np.flatnonzero(hole[:, x])
        if rows.size and rows[0] > 12:
            fold = photo[4 : rows[0] - 4, x].mean(0)
            fill[:, x] += (fold - fill[:, x]) * min(1, (x - CURTAIN) / 12) * np.linspace(1.6, 0, h).clip(0, 1)[:, None]
    fill = cv2.GaussianBlur(fill, (0, 0), 1.5)
    fill += np.random.default_rng(1).normal(0, 1.6, (h, w, 1))  # the photo's grain
    blend = cv2.GaussianBlur(hole.astype(np.float64), (0, 0), 4)
    blend = np.maximum(blend, cv2.dilate(covered, np.ones((5, 5))))[..., None]
    return np.clip(photo * (1 - blend) + fill * blend, 0, 255).astype(np.uint8)


def main():
    photo = cv2.cvtColor(cv2.imread(str(PUBLIC / "ouss-office.png")), cv2.COLOR_BGR2RGB)
    lifted = (255 * (photo / 255.0) ** 0.55).astype(np.uint8)  # opens the shadows
    alpha = soft_mask(lifted, hard_mask(lifted))
    room = empty_room(photo, alpha)
    person = np.dstack([photo, (alpha * 255).astype(np.uint8)])
    OUT.mkdir(exist_ok=True)
    Image.fromarray(room).save(OUT / "room.webp", quality=90, method=6)
    Image.fromarray(person).save(OUT / "person.webp", quality=92, alpha_quality=95, method=6)


if __name__ == "__main__":
    main()
