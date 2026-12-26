export function chartScale(min: bigint, max: bigint) {
  const desiredStep = (max - min + 1n) / 2n
  // Keep identical or nearly flat closes on a readable whole-dollar scale.
  const minimumStep = max / 100n > 100n ? max / 100n : 100n
  const target = desiredStep > minimumStep ? desiredStep : minimumStep
  const magnitude = 10n ** BigInt(target.toString().length - 1)
  const step = [1n, 2n, 5n, 10n].map(factor => factor * magnitude).find(amount => amount >= target)!
  const bottom = min > step ? (min - step) / step * step : 0n
  const top = bottom + 4n * step
  const ticks = [0n, 1n, 2n, 3n, 4n].map(index => top - index * step)
  return { bottom, top, ticks }
}
