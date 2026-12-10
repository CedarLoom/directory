/** Where a reader reports a problem with an entry or asks for its removal. */
export const newIssueUrl = 'https://github.com/CedarLoom/directory/issues/new/choose';

/** The issue form that asks for the removal of an item or the correction of an entry. */
export function issueFormUrl(form: 'removal' | 'correction'): string {
  return `https://github.com/CedarLoom/directory/issues/new?template=${form}.yml`;
}
