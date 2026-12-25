// Tells a company's own network from a home or mobile connection, using what
// ipwho.is says about a visitor's address.

export interface Connection {
  org?: string;
  isp?: string;
  /** "isp" for home and mobile providers, else "business", "education", "government" or "hosting". */
  type?: string;
}

const firstWord = (name: string) => name.toLowerCase().match(/[\p{L}\p{N}]+/u)?.[0];

/** The company behind a connection, or null for an ordinary provider's customer. */
export function companyNetwork({ org, isp, type }: Connection): string | null {
  if (!org) return null;
  if (type && type !== "isp") return org;
  // On a provider's network, only a line registered to someone else is a company:
  // "Comcast IP Services" on "Comcast Cable" is still Comcast.
  return isp && firstWord(org) !== firstWord(isp) ? org : null;
}
