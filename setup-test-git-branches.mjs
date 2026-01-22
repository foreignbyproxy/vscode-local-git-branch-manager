#!/usr/bin/env zx

//Run: npx zx /d/git-branch-manager/setup-test-git-branches.mjs

let branch = await $`git branch --show-current`;

await $`git checkout -b test/test-branch-${Date.now()}`;
await $`git checkout -b test/test-branch-${Date.now()}`;
await $`git checkout -b test/test-branch-${Date.now()}`;
await $`git checkout -b test/test-branch-${Date.now()}`;
await $`git checkout -b test/test-branch-${Date.now()}`;
await $`git checkout ${branch}`;
