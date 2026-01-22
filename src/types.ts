export const enum DeleteStrategy {
	justDoIt = "just-do-it",
	doubleCheckEach = "double-check-each",
	doubleCheckOnce = "double-check-once",
	deleteIfHasRemote = "delete-if-has-remote",
}

export const enum WebviewCommand {
	deleteBranch = "delete-branch",
	refreshBranches = "refresh-branches",
}

export type WebviewCommandDeleteBranch = {
	command: WebviewCommand.deleteBranch;
	data: {
		branches: string[];
	};
};

export type WebviewCommandRefreshBranches = {
	command: WebviewCommand.refreshBranches;
};

export type WebviewCommandMessage = WebviewCommandDeleteBranch | WebviewCommandRefreshBranches;
