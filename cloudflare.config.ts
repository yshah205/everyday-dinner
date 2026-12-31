import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "everyday-dinner",
		compatibilityDate: "2026-11-01",
		entrypoint: "src/worker/index.ts",
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: [
				"/api/*",
			],
		},
		triggers: [
			triggers.scheduled({
				schedule: "*/15 * * * *",
			}),
		],
		env: {
			DEV_MODE: bindings.text("1"),
			DB: bindings.d1({
				name: "everyday-dinner",
				id: "00000000-0000-0000-0000-000000000000",
			}),
		},
	},
});
