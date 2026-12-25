# Commit convention

```
<type>(<module>): <short imperative description>
```

A single line. The module is optional: leave it out when a change spans several areas.

## Types

| Type | When to use it |
|------|----------------|
| `feat` | A new feature or something new for the user |
| `fix` | A bug fix |
| `content` | Site copy, translations, project media, CVs |
| `style` | Look and layout, with no change in logic |
| `refactor` | A code change that neither adds a feature nor fixes a bug |
| `perf` | A performance improvement |
| `test` | Adding or correcting tests |
| `docs` | Documentation only |
| `build` | Dependencies, build setup, migration scripts |
| `ci` | GitHub Actions and Vercel configuration |
| `chore` | Other maintenance |

## Modules

The area being changed: `home`, `hero`, `study`, `chat`, `i18n`, `seo`, `admin`, `projects`, `devis`, `fitness`, `messages`, `analytics`, `alerts`, `cms`, `db`.

## Rules

- Imperative mood, lower case after the colon, no period at the end: "add", not "Added".
- Keep the whole line under 72 characters.
- One logical change per commit.
- Add a body only when the change is complex or the reason isn't clear from the title, such as a migration that must be applied first.
- No `Co-Authored-By`, sign-off or other trailer, and no mention of AI models or tools, in commits or pull requests.

## Examples

```
feat(fitness): add a phone layout
fix(projects): keep long task lists inside their pane
content(home): replace the Barreau de Béjaïa video
style(admin): make the sidebar collapsible
docs: add a commit convention
```

Not like this:

```
Add a phone layout                        no type
fix(projects): Fixed the task lists.      past tense, capital, period
feat: add fitness, fix alerts             two changes in one commit
```
