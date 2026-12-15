import type { Command, Reply } from "../scene/renderer";
import { begin } from "./run";

const send = (reply: Reply) => self.postMessage(reply);
let draw: ReturnType<typeof begin>;

self.onmessage = ({ data }: MessageEvent<Command>) => {
  if (data.kind === "init") {
    if (typeof createImageBitmap !== "undefined") {
      draw = begin(data.canvas, data.setup, send);
    }
    send({ kind: draw ? "started" : "unsupported" });
  } else draw?.(data.update);
};
