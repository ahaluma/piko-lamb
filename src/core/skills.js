/**
 * Which skills a child can meet in a mission (see skills.md, "Needs" and "From age").
 *
 * A skill is open when
 * - every skill it needs is at level 2 or more (the child has shown it), and
 * - the child is old enough (`fromAge`), when the age is known.
 * A skill the child has already played stays open, so nothing disappears again.
 */
export const NEEDED_LEVEL = 2;

export function isSkillOpen(skills, learner, id, age) {
  const def = skills[id];
  if (!def) return false;
  const st = learner.skills[id];
  if (st && (st.attempts > 0 || st.level > 1)) return true;
  if (age != null && def.fromAge != null && age < def.fromAge) return false;
  return (def.needs ?? []).every((n) => (learner.skills[n]?.level ?? 1) >= NEEDED_LEVEL);
}

export function openSkills(skills, learner, age) {
  return Object.keys(skills).filter((id) => isSkillOpen(skills, learner, id, age));
}
