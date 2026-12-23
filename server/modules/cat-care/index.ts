import { catCareAiRoutes } from "./ai-routes.js";
import { catCareRoutes } from "./routes.js";

catCareRoutes.route("/", catCareAiRoutes);

export { catCareRoutes };
