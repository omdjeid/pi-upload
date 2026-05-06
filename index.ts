import type {
	ExtensionAPI,
	ExtensionCommandContext,
} from "@mariozechner/pi-coding-agent";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, extname, resolve } from "node:path";

const IMAGE_MIME: Record<string, string> = {
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".gif": "image/gif",
	".webp": "image/webp",
};

function pickFiles(): string[] {
	if (process.platform !== "win32") {
		throw new Error(
			"File picker is currently implemented for Windows only. Use /upload <path> instead.",
		);
	}

	const script = `
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.OpenFileDialog
$dialog.Title = 'Attach file to Pi'
$dialog.Multiselect = $true
$dialog.Filter = 'Images and files|*.png;*.jpg;*.jpeg;*.gif;*.webp;*.*'
$result = $dialog.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
  $dialog.FileNames | ForEach-Object { Write-Output $_ }
}
`;

	const result = spawnSync(
		"powershell.exe",
		["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", script],
		{ encoding: "utf8" },
	);

	if (result.error) throw result.error;
	if (result.status !== 0)
		throw new Error(result.stderr.trim() || "File picker failed.");
	return result.stdout
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
}

function parseArgs(input: string): string[] {
	const matches = input.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
	return matches.map((part) => part.replace(/^(["'])(.*)\1$/, "$2"));
}

function resolveFiles(args: string[], cwd: string): string[] {
	return args.length > 0
		? args.map((filePath) => resolve(cwd, filePath))
		: pickFiles();
}

function buildContent(files: string[]) {
	const content: Array<
		| { type: "text"; text: string }
		| { type: "image"; data: string; mimeType: string }
	> = [];
	const visiblePaths: string[] = [];

	for (const filePath of files) {
		if (!existsSync(filePath)) throw new Error(`File not found: ${filePath}`);
		const stat = statSync(filePath);
		if (!stat.isFile()) throw new Error(`Not a file: ${filePath}`);

		const mimeType = IMAGE_MIME[extname(filePath).toLowerCase()];
		visiblePaths.push(filePath);

		if (mimeType) {
			content.push({
				type: "image",
				data: readFileSync(filePath).toString("base64"),
				mimeType,
			});
		} else {
			content.push({
				type: "text",
				text: `Attached file reference: ${filePath}\nName: ${basename(filePath)}\nSize: ${stat.size} bytes`,
			});
		}
	}

	content.unshift({
		type: "text",
		text: visiblePaths.join("\n"),
	});
	return content;
}

async function runUpload(args: string, ctx: ExtensionCommandContext) {
	try {
		if (!ctx.isIdle()) {
			ctx.ui.notify(
				"Agent is busy. Try upload again after the current response finishes.",
				"warning",
			);
			return;
		}

		const files = resolveFiles(parseArgs(args), ctx.cwd);
		if (files.length === 0) {
			ctx.ui.notify("No file selected.", "info");
			return;
		}

		const content = buildContent(files);
		const pathText =
			content[0]?.type === "text" ? content[0].text : files.join("\n");
		const currentText = ctx.ui.getEditorText();
		ctx.ui.setEditorText(
			currentText ? `${currentText}\n${pathText}` : pathText,
		);
	} catch (error) {
		ctx.ui.notify(
			error instanceof Error ? error.message : String(error),
			"error",
		);
	}
}

export default function (pi: ExtensionAPI) {
	pi.on("input", async (event, ctx) => {
		if (event.source === "extension") return { action: "continue" };
		const match = event.text.match(/^\/(upload|attach)(?:\s+([\s\S]*))?$/i);
		if (!match) return { action: "continue" };
		await runUpload(match[2] ?? "", ctx as ExtensionCommandContext);
		return { action: "handled" };
	});

	pi.registerCommand("upload", {
		description:
			"Open a file picker and insert selected file paths into the editor",
		handler: async (args: string, ctx: ExtensionCommandContext) =>
			runUpload(args, ctx),
	});

	pi.registerCommand("attach", {
		description:
			"Open a file picker and insert selected file paths into the editor",
		handler: async (args: string, ctx: ExtensionCommandContext) =>
			runUpload(args, ctx),
	});
}
