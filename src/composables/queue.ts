export function createQueue(): (task: () => Promise<void>) => Promise<void> {
  let chain: Promise<void> = Promise.resolve()
  return (task) => {
    const next = chain.then(task, task)
    chain = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }
}
