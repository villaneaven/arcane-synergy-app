import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Tests import from "vitest" explicitly rather than relying on globals, so
// Testing Library's automatic cleanup is not registered for us.
afterEach(() => {
  cleanup();
});

// jsdom lacks a few browser APIs that Radix Select and Popover call when they
// open. No-op stand-ins let tests open them and pick options.
if (typeof window !== "undefined") {
  const proto = window.HTMLElement.prototype;
  proto.hasPointerCapture ??= () => false;
  proto.setPointerCapture ??= () => {};
  proto.releasePointerCapture ??= () => {};
  proto.scrollIntoView ??= () => {};

  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
