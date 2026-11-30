export function parseOrigins(csv: string | undefined): string[];
export function officeHostsSource(siteUrl: string | undefined, rootDomain: string): string | null;
export function contentSecurityPolicy(options?: {
  dev?: boolean;
  mediaHosts?: string[];
  postcodeScriptUrl?: string;
  siteUrl?: string;
  frameAncestors?: string[];
}): string;
