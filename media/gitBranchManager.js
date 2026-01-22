const vscodeAPI = acquireVsCodeApi();

const form = document.getElementById("git-branch-manager-form");
form.addEventListener("submit", function (event) {
	event.preventDefault();
	const form = event.currentTarget;
	const formData = new FormData(form);
	const selectedBranches = formData.getAll("branch");

	vscodeAPI.postMessage({
		command: "delete-branch",
		data: {
			branches: selectedBranches,
		},
	});
});

const refresh = document.getElementById("refresh");
if (refresh) {
	refresh.addEventListener("click", function (event) {
		vscodeAPI.postMessage({
			command: "refresh-branches",
		});
	});
}
