"""Cuts the About photo out of its room.

    python scripts/about/cutout.py

Reads public/ouss-room.webp and writes public/ouss-seated.webp in the same
1536x1024 frame: Oussama and the things around him on the floor, on
transparent, with a soft shadow under them.

The outlines below were drawn for that one photo. Needs opencv-python, numpy
and Pillow.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / "public"


def shape(*points):
    return np.array(points, np.float64)


BODY = shape(
    (772, 375), (760, 385), (757, 400), (750, 407), (742, 404), (730, 399), (705, 402), (680, 417), (660, 422), (640, 432),
    (622, 436), (605, 445), (585, 449), (555, 447), (520, 454), (490, 470), (465, 490), (455, 512), (460, 537),
    (472, 557), (484, 566), (470, 582), (460, 598), (460, 613), (451, 645), (433, 690), (432, 710), (431, 742),
    (421, 767), (410, 822), (440, 870), (480, 950), (612, 950), (680, 949), (840, 950), (1066, 950), (1080, 880), (1255, 709),
    (1280, 704), (1300, 692), (1322, 668), (1326, 655), (1326, 622), (1317, 600), (1300, 575), (1277, 555),
    (1257, 537), (1240, 526), (1220, 526), (1205, 515), (1187, 502), (1170, 501), (1150, 485), (1140, 470),
    (1115, 450), (1090, 435), (1065, 422), (1042, 420), (1037, 400), (1035, 382), (1020, 365), (1000, 357),
    (955, 355), (940, 340), (780, 340),
)
GUITAR = shape(
    (97, 157), (122, 160), (147, 167), (155, 185), (163, 190), (164, 198), (168, 210), (173, 215), (176, 226), (182, 228),
    (183, 235), (177, 238), (178, 248), (181, 254), (195, 300), (209, 350), (224, 400), (239, 450), (250, 484),
    (270, 484), (290, 487), (305, 496), (316, 512), (323, 530), (328, 555), (330, 580), (337, 600), (350, 620),
    (370, 650), (388, 680), (398, 712), (401, 745), (397, 768), (388, 785), (372, 799), (190, 790), (125, 640),
    (118, 600), (108, 580), (105, 558), (118, 532), (120, 505), (153, 485), (167, 478), (207, 475), (201, 450), (188, 400),
    (175, 350), (163, 300), (151, 256), (130, 238), (126, 229), (118, 231), (108, 224), (107, 217), (121, 219), (115, 208),
    (103, 206), (102, 199), (111, 198), (106, 189), (93, 187), (92, 180), (102, 180), (97, 163),
)
CLAPPER = shape(
    (2, 643), (5, 635), (15, 632), (45, 628), (157, 609), (163, 632), (48, 652), (64, 665), (168, 660), (172, 683),
    (198, 777), (198, 826), (92, 831), (92, 811), (60, 806), (28, 692), (15, 692),
)
BOOKS = shape(
    (90, 830), (158, 822), (157, 800), (160, 783), (170, 774), (205, 770), (227, 769), (228, 764), (248, 764), (250, 768),
    (280, 766), (280, 760), (301, 760), (305, 766), (320, 766), (335, 773), (355, 787), (372, 800), (376, 818),
    (457, 829), (461, 835), (461, 874), (480, 878), (487, 884), (488, 925), (485, 931), (492, 934), (497, 945),
    (496, 962), (470, 966), (300, 970), (250, 970), (75, 966), (75, 950), (70, 940), (82, 936), (82, 893), (77, 890),
    (78, 886), (95, 885), (90, 879), (97, 870), (97, 836),
)
HEADPHONES = shape(
    (1065, 920), (1070, 900), (1077, 890), (1100, 875), (1120, 862), (1145, 855), (1200, 856), (1250, 863), (1300, 875),
    (1350, 887), (1395, 895), (1412, 903), (1417, 920), (1416, 965), (1405, 975), (1320, 976), (1307, 985), (1285, 996),
    (1200, 998), (1180, 992), (1115, 991), (1095, 977), (1075, 965), (1065, 945),
)
GAMEPAD = shape(
    (838, 970), (840, 955), (850, 930), (867, 915), (885, 909), (977, 911), (1005, 912), (1022, 920), (1035, 940),
    (1045, 965), (1045, 982), (1035, 990), (1020, 989), (1008, 980), (990, 969), (898, 969), (882, 978), (870, 986),
    (850, 988), (840, 983),
)
POPCORN = shape(
    (1347, 792), (1357, 789), (1357, 780), (1365, 775), (1382, 779), (1395, 765), (1415, 767), (1427, 752), (1442, 748), (1456, 755),
    (1460, 765), (1480, 759), (1492, 767), (1510, 767), (1520, 779), (1530, 783), (1534, 792), (1534, 860), (1530, 920),
    (1522, 967), (1490, 975), (1420, 973), (1400, 960), (1370, 887), (1353, 803),
)
BALL = shape(
    (1150, 655), (1190, 660), (1222, 674), (1249, 700), (1262, 724), (1272, 750), (1278, 775), (1280, 795), (1277, 822),
    (1268, 848), (1256, 868), (1180, 900), (1080, 888), (1040, 840), (1026, 790), (1040, 730), (1070, 690), (1110, 662),
)
# A leaf that hangs over the dark side of the guitar.
LEAF = shape((104, 494), (124, 496), (133, 520), (134, 552), (112, 552), (104, 535))
# Room seen between his legs, and behind his knee.
GAPS = [
    shape((611, 864), (622, 875), (636, 895), (652, 920), (682, 951), (613, 951), (617, 925), (612, 895)),
    shape((651, 592), (668, 593), (685, 597), (695, 613), (697, 638), (680, 625), (662, 607)),
]
# The hair lies between these two; its colour decides the rest.
HAIR_IN = shape(
    (748, 220), (778, 192), (805, 176), (840, 160), (885, 164), (922, 179), (952, 205), (965, 240), (965, 290),
    (948, 330), (945, 372), (772, 372), (750, 330), (735, 300), (735, 250),
)
HAIR_OUT = shape(
    (708, 200), (740, 160), (790, 150), (835, 140), (890, 136), (945, 150), (980, 185), (992, 250), (985, 300),
    (962, 330), (957, 358), (940, 385), (775, 385), (752, 370), (735, 345), (712, 310), (704, 260),
)


def fill(size, *areas):
    mask = np.zeros(size, np.uint8)
    for area in areas:
        cv2.fillPoly(mask, [np.round(area * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return mask


def popcorn(photo):
    """The bucket, and above its rim only the pale kernels, not the dark between them."""
    mask = fill(photo.shape[:2], POPCORN)
    pale = ((photo.min(2) > 95) & (mask > 127)).astype(np.uint8)
    pale[797:] = mask[797:] > 127
    pale = cv2.morphologyEx(pale, cv2.MORPH_CLOSE, np.ones((3, 3)))
    outlines, _ = cv2.findContours(pale, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    solid = np.zeros_like(mask)
    cv2.drawContours(solid, [max(outlines, key=cv2.contourArea)], -1, 255, -1)
    return np.minimum(mask, cv2.GaussianBlur(solid, (0, 0), 0.8))


def hair(photo):
    size = photo.shape[:2]
    mask = np.full(size, cv2.GC_BGD, np.uint8)
    mask[fill(size, HAIR_OUT) > 127] = cv2.GC_PR_BGD
    inner = fill(size, HAIR_IN) > 127
    near = cv2.dilate(inner.astype(np.uint8), np.ones((15, 15))) > 0
    mask[near & (mask == cv2.GC_PR_BGD)] = cv2.GC_PR_FGD
    mask[inner] = cv2.GC_FGD
    mask[fill(size, BODY) > 127] = cv2.GC_FGD
    # Only the wall around the head, so its colours are the ones that count.
    y0, y1, x0, x1 = 100, 400, 660, 1040
    part = mask[y0:y1, x0:x1].copy()
    cv2.grabCut(photo[y0:y1, x0:x1].copy(), part, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    solid = np.zeros(size)
    solid[y0:y1, x0:x1] = np.isin(part, (cv2.GC_FGD, cv2.GC_PR_FGD))
    return solid


def follow(photo, target, radius, eps):
    """Colour guided filter: moves the outline onto the edge in the photo."""
    guide = photo.astype(np.float64) / 255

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
    return (box(slope) * guide).sum(-1) + box(offset)


def smooth(alpha):
    """Irons the steps out of the outline and draws it in by half a pixel, away from the wall."""
    def iron(sigma, width):
        return np.clip((cv2.GaussianBlur(alpha, (0, 0), sigma) - 0.56) / width + 0.5, 0, 1)

    # Whatever stood in the rug has a rougher edge.
    low = np.clip((np.arange(alpha.shape[0]) - 925) / 20, 0, 1)[:, None]
    return iron(1.8, 0.4) * (1 - low) + iron(3, 0.3) * low


def clean(photo, alpha):
    """Edge pixels still hold some wall: give them the colour just inside the edge."""
    sure = (alpha > 0.97).astype(np.float64)
    total, weight = np.zeros(photo.shape), np.zeros(alpha.shape)
    for sigma, share in ((1.5, 1), (4, 1e-2), (12, 1e-5)):
        total += share * cv2.GaussianBlur(photo * sure[..., None], (0, 0), sigma)
        weight += share * cv2.GaussianBlur(sure, (0, 0), sigma)
    inside = total / np.maximum(weight, 1e-12)[..., None]
    return photo * sure[..., None] + inside * (1 - sure[..., None])


def main():
    photo = np.array(Image.open(PUBLIC / "ouss-room.webp").convert("RGB"))
    size = photo.shape[:2]
    lifted = (255 * (photo / 255.0) ** 0.5).astype(np.uint8)  # opens the shadows

    things = fill(size, BODY, GUITAR, CLAPPER, BOOKS, HEADPHONES, GAMEPAD, BALL)
    things = np.maximum(things, popcorn(lifted))
    things = np.minimum(things, 255 - fill(size, *GAPS)) / 255.0
    edge = np.clip((follow(lifted, things, 3, 1e-3) - 0.2) / 0.6, 0, 1)
    # The outline may only move a few pixels.
    band = np.ones((7, 7))
    alpha = np.clip(edge, cv2.erode(things, band), cv2.dilate(things, np.ones((3, 3))))

    head = np.clip((follow(lifted, np.maximum(hair(lifted), things), 7, 3e-4) - 0.3) / 0.6, 0, 1)
    zone = cv2.GaussianBlur((fill(size, HAIR_OUT) > 127).astype(np.float64), (0, 0), 2)
    alpha = smooth(alpha) * (1 - zone) + head * zone
    alpha[alpha < 0.03] = 0

    photo = cv2.inpaint(photo, fill(size, LEAF), 5, cv2.INPAINT_TELEA)
    color = clean(photo.astype(np.float64), alpha)
    # A low, soft shadow so nothing floats once the rug is gone.
    shadow = np.zeros(size)
    for center, axes in (((285, 966), (225, 13)), ((760, 958), (330, 13)), ((1240, 984), (190, 13)), ((1470, 972), (75, 11))):
        layer = np.zeros(size)
        cv2.ellipse(layer, center, axes, 0, 0, 360, 1, -1)
        shadow = np.maximum(shadow, cv2.GaussianBlur(layer, (0, 0), 9))
    # Gone before the sides of the picture, which would cut it off.
    across = np.arange(size[1])
    shadow *= 0.5 * np.clip(np.minimum(across, size[1] - 1 - across) / 60, 0, 1)
    out = alpha + shadow * (1 - alpha)
    color *= (alpha / np.maximum(out, 1e-6))[..., None]
    picture = np.dstack([color, out * 255]).round().clip(0, 255).astype(np.uint8)
    Image.fromarray(picture).save(PUBLIC / "ouss-seated.webp", quality=90, alpha_quality=95, method=6)


if __name__ == "__main__":
    main()
