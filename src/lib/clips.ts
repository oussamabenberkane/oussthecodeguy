// The project clips that also exist as a smaller AV1 copy, `<name>.av1.mp4`
// beside the original. A clip that isn't listed plays from its own file.
// Made with: ffmpeg -i x.mp4 -an -c:v libsvtav1 -preset 6 -crf 44 -g 150
//   -pix_fmt yuv420p -movflags +faststart x.av1.mp4

export const AV1_CLIPS = new Set([
  "/projects/barreau-app.mp4",
  "/projects/esprit-livre.mp4",
  "/projects/flowzone.mp4",
  "/projects/ids-delivery.mp4",
  "/projects/mystay.mp4",
  "/projects/original-gym-window.mp4",
  "/projects/orkestra-cockpit.mp4",
  "/projects/sila.mp4",
  "/projects/voteer.mp4",
  "/projects/wedey-window.mp4",
]);

export const av1Copy = (src: string) => src.replace(/\.mp4$/, ".av1.mp4");

let smooth: Promise<boolean> | undefined;

/** Whether this browser plays AV1 at the clips' size without dropping frames. */
const playsAv1 = () =>
  (smooth ??= (async () => {
    try {
      const { supported, smooth } = await navigator.mediaCapabilities.decodingInfo({
        type: "file",
        video: {
          contentType: 'video/mp4; codecs="av01.0.08M.08"',
          width: 1920,
          height: 1080,
          bitrate: 1_500_000,
          framerate: 30,
        },
      });
      return supported && smooth;
    } catch {
      return false; // an older browser
    }
  })());

/** The file to play for a clip: its AV1 copy where that works, else the clip itself. */
export const pickClip = async (src: string) => (AV1_CLIPS.has(src) && (await playsAv1()) ? av1Copy(src) : src);
