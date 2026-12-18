import { execFileSync } from 'node:child_process'

const user = 'ellsphillips'
const grey = '#8e8e93'
const fields = 'edges { size node { name color } }'

function pages(query) {
  const args = ['api', 'graphql', '--paginate', '--slurp', '-f', `query=query($endCursor: String) { ${query} }`]
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 60_000 }))
}

export async function languages() {
  const results = pages(`
    user(login: "${user}") {
      repositories(first: 100, after: $endCursor, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes { name isArchived languages(first: 100) { totalSize totalCount ${fields} } }
      }
    }`)
  const repos = results.flatMap(page => page.data.user.repositories.nodes)
  if (repos.length !== results[0].data.user.repositories.totalCount) throw new Error('Incomplete repository list')

  const totals = new Map()
  let count = 0
  for (const repo of repos) {
    if (repo.isArchived || repo.name === user) continue
    const { totalSize, totalCount } = repo.languages
    let { edges } = repo.languages
    // gh paginates one connection at a time. Fetch unusually large language lists separately.
    if (edges.length < totalCount) {
      edges = pages(`
        repository(owner: "${user}", name: "${repo.name}") {
          languages(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor } ${fields} }
        }`).flatMap(page => page.data.repository.languages.edges)
    }
    if (edges.length !== totalCount || edges.reduce((sum, edge) => sum + edge.size, 0) !== totalSize) {
      throw new Error(`Incomplete language data for ${repo.name}`)
    }
    if (!totalSize) continue
    // Give each repository equal weight, as on ellsphillips.com.
    count++
    for (const { size, node: { name, color } } of edges) {
      const entry = totals.get(name) ?? { name, color: color ?? grey, share: 0 }
      entry.share += size / totalSize
      totals.set(name, entry)
    }
  }
  if (!count) throw new Error('No public repositories with language data')

  const entries = [...totals.values()].sort((a, b) => b.share - a.share)
  const rest = entries.splice(5)
  if (rest.length) entries.push({ name: 'Other', color: grey, share: rest.reduce((sum, e) => sum + e.share, 0) })
  for (const entry of entries) entry.share /= count
  return { count, entries }
}
