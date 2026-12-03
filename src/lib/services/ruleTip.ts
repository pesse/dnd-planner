import { ruleDisplayName, ruleText, type RuleInfo } from '../libraries/rulesLibrary';
import { RULE_CATEGORY_DE } from '../schemas/rule';
import { sourceLabel } from './sourceRegistry';

/** Die Herkunft steht nur da, wo sie nicht das SRD ist — dort ist sie der Normalfall. */
export function ruleTipMarkdown(r: RuleInfo): string {
  const meta = [RULE_CATEGORY_DE[r.category], r.source === 'srd-2024' ? '' : sourceLabel(r.source)]
    .filter(Boolean)
    .join(' · ');
  return `**${ruleDisplayName(r)}** · *${meta}*\n\n${ruleText(r)}`;
}
