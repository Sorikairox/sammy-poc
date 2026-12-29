/** `null` for anything that isn't a plain, positive number. Accepts "1,200" and full-width "１２００". */
export const parseNumber = (value: string) => {
  const plain = value.normalize("NFKC").replace(/,/g, "").trim()
  const number = Number(plain)
  return plain && Number.isFinite(number) && number >= 0 ? number : null
}
