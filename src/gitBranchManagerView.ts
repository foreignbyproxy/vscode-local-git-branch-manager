import * as path from "path";
import * as vscode from "vscode";
import { Logger } from "./logger";
import { GitManager } from "./gitManager";

import { Disposable } from "./disposable";

import { transformGetBranchesOutput } from "./utils";

import {
	WebviewCommandMessage,
	WebviewCommandDeleteBranch,
	WebviewCommandRefreshBranches,
} from "./types";

export class GitBranchManagerView extends Disposable {
	public static currentView: GitBranchManagerView | undefined;

	private readonly logger: Logger;
	private readonly gitManager: GitManager;
	private readonly context: vscode.ExtensionContext;

	private readonly panel: vscode.WebviewPanel;

	public static createOrShow(
		context: vscode.ExtensionContext,
		gitManager: GitManager,
		logger: Logger
	) {
		if (GitBranchManagerView.currentView) {
			logger.log("Show current view");
			GitBranchManagerView.currentView.reveal();
		} else {
			logger.log("Creating new view");
			GitBranchManagerView.currentView = new GitBranchManagerView(
				context,
				gitManager,
				logger
			);
		}
	}

	private constructor(context: vscode.ExtensionContext, gitManager: GitManager, logger: Logger) {
		super();

		this.logger = logger;
		this.gitManager = gitManager;
		this.context = context;

		this.panel = vscode.window.createWebviewPanel(
			"git-branch-manager",
			"Git Branch Manager",
			vscode.ViewColumn.One,
			{
				enableScripts: true,
				localResourceRoots: [vscode.Uri.file(path.join(context.extensionPath, "media"))],
			}
		);

		// Handle messages from the webview
		this.panel.webview.onDidReceiveMessage(
			this.handleOnDidReceiveMessage,
			this,
			context.subscriptions
		);

		this.panel.onDidDispose(() => {
			GitBranchManagerView.currentView = undefined;
		});

		this.update();
	}

	/**
	 * Update the HTML document loaded in the Webview.
	 */
	private update() {
		return this.gitManager
			.getBranches()
			.then((results) => {
				const branches = transformGetBranchesOutput(results);
				this.panel.webview.html = this.getHtmlForWebview(branches);
			})
			.catch((err: Error) => {
				this.logger.error(err.message);
				vscode.window.showErrorMessage(
					"Could not get branches. Make sure Git is accessible and the workspace contains a Git respository."
				);
				return;
			});
	}

	/**
	 * Update the HTML document loaded in the Webview.
	 */
	private reveal() {
		this.panel.reveal();
	}

	/**
	 * Get the HTML document to be loaded in the Webview.
	 * @returns The HTML.
	 */
	private getHtmlForWebview(branches: string[]) {
		const myStyle = this.panel.webview.asWebviewUri(
			vscode.Uri.joinPath(this.context.extensionUri, "media", "gitBranchManager.css")
		);

		return /*html*/ `<!DOCTYPE html>
		<html lang="en">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<title>Git Branch Manager</title>
				<link href="${myStyle}" rel="stylesheet" />
			</head>
			<body>
				<div id="view">
					<form id="git-branch-manager-form" action="">
						<div id="header">
							<button id="refresh" type="button">Refresh</button>
							<button id="delete" type="submit">Delete</button>
							<button id="reset" type="reset">Clear</button>
						</div>
						<table id="branch-table">
							<thead>
								<tr>
									<td></td>
									<td>Branch Name</td>
									<td>Last Commit</td>
									<td>Last Commit (Date)</td>
									<td>Has Remote?</td>
								</tr>
							</thead>
							<tbody>
								${this.getBranchTableRows(branches)}
							</tbody>
						</table>
					</form>
				</div>
			</body>
			<script>
				const vscodeAPI = acquireVsCodeApi();

				const form = document.getElementById("git-branch-manager-form");
				form.addEventListener("submit", function (event) {
					event.preventDefault();
					const form = event.currentTarget;
					const formData = new FormData(form);
					const selectedBranches = formData.getAll('branch');
					console.log(selectedBranches);

					vscodeAPI.postMessage({
						command: 'delete-branch',
						data: {
							branches: selectedBranches
						}
					})
				});

				const refresh = document.getElementById("refresh");
				if(refresh) {
					refresh.addEventListener("click", function (event) {
						vscodeAPI.postMessage({
							command: 'refresh-branches',
						})
					});
				}

			</script>
		</html>`;
	}

	private getBranchTableRows(branches: string[]) {
		let output = "";

		branches.forEach((branch, index) => {
			const id = `branch-${index}`;

			output += /* html */ `
				<tr>
					<td>
						<label for="${id}">
							<input id="${id}" name="branch" type="checkbox" value="${branch}">
						</label>
					</td>
					<td>${branch}</td>
					<td></td>
					<td></td>
					<td></td>
				</tr>
			`;
		});

		return output;
	}

	private handleOnDidReceiveMessage(message: WebviewCommandMessage) {
		switch (message.command) {
			case "delete-branch":
				this.deleteBranchCommand(message);
				break;
			case "refresh-branches":
				this.refreshBranchesCommand(message);
				break;
			default:
				vscode.window.showErrorMessage("Could not find command.");
				break;
		}
	}

	private async deleteBranchCommand({ data }: WebviewCommandDeleteBranch) {
		const promises = data.branches.map((branch) => {
			return this.gitManager.deleteBranch(branch);
		});

		const results = await Promise.allSettled(promises).catch((err: Error) => {
			vscode.window.showErrorMessage(`Failed to delete branches. ${err.message}`);
		});

		if (results) {
			let success = 0;
			let failed = 0;

			results.forEach((result, index) => {
				if (result.status === "fulfilled") {
					success++;
				}

				if (result.status === "rejected") {
					failed++;

					const errorMessage = this.getRejectedErrorMessage(result.reason.message);

					vscode.window.showErrorMessage(
						`Failed to deleted "${data.branches[index]}" branch. ${errorMessage}`
					);
				}
			});

			if (success === data.branches.length) {
				vscode.window.showInformationMessage(`Deleted (${data.branches.length}) branches.`);
			} else if (failed === data.branches.length) {
				vscode.window.showErrorMessage(
					`Failed to deleted (${data.branches.length}) branches. Check error messages for more details.`
				);
			} else {
				vscode.window.showErrorMessage(
					`Deleted (${success}) branches but failed to delete (${failed}) branches. Check error messages for more details.`
				);
			}

			this.update();
		}
	}

	private async refreshBranchesCommand(_: WebviewCommandRefreshBranches) {
		this.update();
	}

	private getRejectedErrorMessage(message: string) {
		const regex = new RegExp(/(?<=error:)(.*?)(?=\n)/, "g");
		const results = message.match(regex);
		return results?.pop()?.trim() || "";
	}
}
