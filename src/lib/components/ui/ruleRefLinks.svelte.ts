/** Regelverweise (`[Liegend](rule:srd-2024_prone)`) im Regeltext: Tooltip und Sprung zur Karte. */
import { getRuleByKey } from '../../libraries/rulesLibrary';
import { ruleTipMarkdown } from '../../services/ruleTip';
import { RULE_REF_SCHEME, openRuleRef } from '../../app/vaultLinks';
import { createRefLinks } from './refLinks.svelte';

const links = createRefLinks<string>({
  scheme: RULE_REF_SCHEME,
  async load(key) {
    const rule = await getRuleByKey(key);
    return rule ? ruleTipMarkdown(rule) : null;
  },
  open: (key) => void openRuleRef(key),
});

export const ruleRefTip = {
  get text() {
    return links.tip.data;
  },
  get x() {
    return links.tip.x;
  },
  get y() {
    return links.tip.y;
  },
};

export const ruleRefLinks = links.action;
