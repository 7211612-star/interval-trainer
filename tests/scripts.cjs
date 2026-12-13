const fs = require("node:fs");
const vm = require("node:vm");

// Load classic scripts together in page order, with a fresh global scope per test.
module.exports = function loadScripts(...names) {
  const page = vm.createContext({});
  for (const name of names) {
    const filename = require.resolve("../" + name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), page, { filename });
  }
  return page;
};
