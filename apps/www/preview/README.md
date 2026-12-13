# Recipe morph preview (www)

Packed demo sites are synced here for create/docs style morphing.

```bash
pnpm demos:pack
pnpm preview:generate-ui
pnpm preview:sync-recipes
```

- `generated/ui/<style>/` — shadcn packs from demos
- `ui/` — proxies that swap pack by `PreviewStyleProvider`
- `mounts/<recipe>/` + `recipes/<recipe>/` — gitignored; rebuilt by sync
