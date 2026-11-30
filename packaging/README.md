# Building the plugin

The numbered files at the repository root are the source. `dist/` and `.claude-plugin/marketplace.json` are generated; do not edit them by hand. The version comes from the `Version x.y.z` line in the root `README.md`, which is also copied into the plugin with `LICENSE`.

```bash
node packaging/build-plugin.mjs
```

```bash
node --test scripts/test/scripts.test.mjs scripts/test/unslop-scan.test.mjs scripts/test/unslop-checkpoint.test.mjs scripts/test/design-check.test.mjs packaging/test/gate-guard.test.mjs
```

```bash
claude plugin validate --strict dist/unslop/plugins/unslop
```

For a release, raise the version in `README.md` and `kitVersion` in `08-phase-plan-and-gates.md`, rebuild, and zip the contents of `dist/unslop/plugins/unslop`.
