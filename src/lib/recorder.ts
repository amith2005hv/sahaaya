export type RecorderError = "denied" | "capture" | "unsupported";

export interface RecordingHandle {
  /** Stops recording; the clip is then passed to onDone. */
  stop: () => void;
}

/** Records microphone audio in the browser. Nothing is sent anywhere by this function. */
export function startRecording(options: {
  maxMs: number;
  onDone: (clip: Blob) => void;
  onCancel: () => void;
  onError: (reason: RecorderError) => void;
}): RecordingHandle {
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const chunks: Blob[] = [];

  const release = () => {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  };

  const handle: RecordingHandle = {
    stop() {
      stopped = true;
      clearTimeout(timer);
      if (recorder && recorder.state !== "inactive") recorder.stop();
      else {
        release();
        options.onCancel();
      }
    },
  };

  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === "undefined"
  ) {
    queueMicrotask(() => options.onError("unsupported"));
    return handle;
  }

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((s) => {
      if (stopped) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = s;
      recorder = new MediaRecorder(s);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder?.mimeType || "audio/webm";
        release();
        options.onDone(new Blob(chunks, { type }));
      };
      recorder.start();
      timer = setTimeout(() => handle.stop(), options.maxMs);
    })
    .catch((err: unknown) => {
      const name = (err as { name?: string })?.name;
      options.onError(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "capture");
    });

  return handle;
}
