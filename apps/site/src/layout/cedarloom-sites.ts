// The CedarLoom sites, linked from each of them with the same labels and in the same order.
type Site = { readonly label: string; readonly href: string };

export const cedarloomSites: readonly Site[] = [
  { label: 'CedarLoom', href: 'https://cedarloom.github.io/cedarloom/' },
  { label: 'App', href: 'https://cedarloom.github.io/app/' },
  { label: 'Directory', href: 'https://cedarloom.github.io/directory/' },
];

export const orcaPlugins: readonly Site[] = [
  { label: 'orca-cedarloom', href: 'https://cedarloom.github.io/orca-cedarloom/' },
  { label: 'orca-cswap', href: 'https://cedarloom.github.io/orca-cswap/' },
  { label: 'orca-ponytail', href: 'https://cedarloom.github.io/orca-ponytail/' },
];
