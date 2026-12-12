/**
 * Near-miss gate shared by Core Pilot and Sky Glide.
 *
 * Arm `body` when it enters `nearR` while the player can still be hit, and
 * return true on the single frame it leaves that radius still armed. A frame
 * with `vulnerable` false clears the arm, so the bonus never pays on the way
 * into a collision or during invulnerability. Each body pays at most once.
 *
 * The caller scores a true result itself (view.set, not view.add) and treats
 * a real hit by clearing the body instead of asking again.
 *
 * @param {{ nearEligible?: boolean, inNear?: boolean, nearDone?: boolean }} body
 * @param {number} dist distance from the player to the hazard
 * @param {number} nearR
 * @param {boolean} vulnerable true only while a hit would count
 * @returns {boolean}
 */
export function trackNearMiss(body, dist, nearR, vulnerable) {
  if (body.nearDone) {
    body.inNear = dist < nearR;
    return false;
  }
  const inZone = dist < nearR;
  let award = false;
  if (!vulnerable) {
    body.nearEligible = false;
  } else if (inZone && !body.inNear) {
    body.nearEligible = true;
  } else if (!inZone && body.nearEligible) {
    body.nearEligible = false;
    body.nearDone = true;
    award = true;
  }
  body.inNear = inZone;
  return award;
}
