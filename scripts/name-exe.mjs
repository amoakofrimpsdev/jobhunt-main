// Gives Jobhunt.exe its own name, version and icon in place of Node's: Explorer, Task Manager and the firewall's
// question show them.
//   node scripts/name-exe.mjs path/to/Jobhunt.exe 0.4.0 path/to/icon.ico
import { readFileSync, writeFileSync } from "node:fs";
import { Data, NtExecutable, NtExecutableResource, Resource } from "resedit";

const [file, version, icon] = process.argv.slice(2);
const exe = NtExecutable.from(readFileSync(file));
// Where each section sits in memory. Windows cannot start the program if anything but the resources has moved.
const layout = (e) => JSON.stringify(e.getAllSections().map((s) => [s.info.name, s.info.virtualAddress]));
const before = layout(exe);
const res = NtExecutableResource.from(exe);

const info = Resource.VersionInfo.fromEntries(res.entries)[0];
const language = info.getAllLanguagesForStringValues()[0];
const [major, minor, patch] = version.split(".").map(Number);
info.setFileVersion(major, minor, patch, 0, language.lang);
info.setProductVersion(major, minor, patch, 0, language.lang);
info.setStringValues(language, {
  ProductName: "Jobhunt", FileDescription: "Jobhunt", CompanyName: "Jobhunt", InternalName: "Jobhunt",
  OriginalFilename: "Jobhunt.exe", FileVersion: version, ProductVersion: version,
  LegalCopyright: "Contains Node.js, copyright Node.js contributors, MIT license.",
});
info.outputToResourceEntries(res.entries);

const group = Resource.IconGroupEntry.fromEntries(res.entries)[0];
Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, Data.IconFile.from(readFileSync(icon)).icons.map((i) => i.data));

res.outputResource(exe);
const out = Buffer.from(exe.generate());
const made = NtExecutable.from(out);
if (layout(made) !== before) throw new Error("Renaming moved a section of the program; not written.");
if (!NtExecutableResource.from(made).entries.some((e) => e.id === "NODE_SEA_BLOB")) throw new Error("The launcher is not in the program: run postject first.");
writeFileSync(file, out);
