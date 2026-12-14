---
category: convention
subject: plugin-source-is-fork
---

The plugin must install from this fork (woody43567/graphene), never from upstream alexjbarnes/graphene. The fork carries changes specific to the user's requirements. In .claude-plugin/marketplace.json, the plugin source url must be https://github.com/woody43567/graphene.git, and the user's ~/.claude/settings.json marketplace entry "graphene" must be repo woody43567/graphene. Keep the `upstream` git remote only for pulling fixes selectively. Never merge upstream wholesale without asking. Repointed 2026-12-14; before that, both places pointed at upstream, so the machine ran upstream 0.11.6, not the fork.
