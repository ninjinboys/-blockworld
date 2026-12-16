"use strict";

importScripts("./continent.js?v=forge1", "./continent-map.js?v=forge1");

self.onmessage = ({ data: { id, bounds, wide, tall, detail } }) => {
  try {
    const pixels = rasterContinentMap(continent, bounds, wide, tall, detail);
    self.postMessage({ id, pixels, wide, tall }, [pixels.buffer]);
  } catch {
    self.postMessage({ id });
  }
};
