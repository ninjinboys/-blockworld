"use strict";

importScripts("./continent.js?v=wildlands2", "./continent-map.js?v=wildlands2");

self.onmessage = ({ data: { id, bounds, wide, tall, detail } }) => {
  try {
    const pixels = rasterContinentMap(continent, bounds, wide, tall, detail);
    self.postMessage({ id, pixels, wide, tall }, [pixels.buffer]);
  } catch {
    self.postMessage({ id });
  }
};
