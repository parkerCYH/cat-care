import { OpenAPIHono } from "@hono/zod-openapi";
import { catCareAiRoutes } from "./ai-routes.js";
import { catRoutes } from "./cat-routes.js";
import { bowelMovementRoutes } from "./bowel-movement-routes.js";
import { weightRecordRoutes } from "./weight-record-routes.js";
import { fluidInjectionRoutes } from "./fluid-injection-routes.js";
import { vomitRecordRoutes } from "./vomit-record-routes.js";
import { bloodworkRecordRoutes } from "./bloodwork-record-routes.js";
import { visitRecordRoutes } from "./visit-record-routes.js";
import { feedingRecordRoutes } from "./feeding-record-routes.js";
import { timelineRoutes } from "./timeline-routes.js";

export const catCareRoutes = new OpenAPIHono();

catCareRoutes.route("/", catRoutes);
catCareRoutes.route("/", bowelMovementRoutes);
catCareRoutes.route("/", weightRecordRoutes);
catCareRoutes.route("/", fluidInjectionRoutes);
catCareRoutes.route("/", vomitRecordRoutes);
catCareRoutes.route("/", bloodworkRecordRoutes);
catCareRoutes.route("/", visitRecordRoutes);
catCareRoutes.route("/", feedingRecordRoutes);
catCareRoutes.route("/", timelineRoutes);
catCareRoutes.route("/", catCareAiRoutes);
