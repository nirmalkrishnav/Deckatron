export { createApp } from "./app.js";
export { SlidePlanSchema, RenderSpecSchema, SlideError, validatePlan, validateSpec } from "./contracts.js";
export type { SlidePlan, RenderSpec, FailureCategory } from "./contracts.js";
export { createGenerator } from "./generator.js";
export type { SlideResult, Renderer } from "./generator.js";
export { createAzureProvider } from "./provider.js";
export type { SelectionProvider, Selection } from "./provider.js";
export { renderSlide } from "./render.js";
