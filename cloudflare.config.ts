import process from "node:process";
import { bindings, defineConfig } from "cf/config";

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
		env: {
			// The test clock and the reset button. Off in the copy shared with the family (ED_SHARE=1).
			DEV_MODE: bindings.text(process.env.ED_SHARE ? "0" : "1"),
			// The daily schedule (decide at 2 pm): on for the family, off while developing.
			SCHEDULE: bindings.text(process.env.ED_SHARE ? "1" : "0"),
			// Create our family and starter dishes on first use.
			SEED_FAMILY: bindings.text("1"),
			DB: bindings.d1({
				name: "everyday-dinner",
				// The hosted database for the family copy; a local stand-in while developing.
				id: process.env.ED_SHARE ? "ad284902-9da6-4996-8986-d5ce3434118d" : "00000000-0000-0000-0000-000000000000",
			}),
		},
	},
});
