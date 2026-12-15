import { useState } from "react"
import type { EquipmentDetails } from "../../shared/equipment"
import {
  Gem,
  Shield,
  Swords,
  FlaskConical,
  Crown,
  Hand,
  Footprints,
  Circle,
  Coins,
  Shirt,
} from "lucide-react"

export function SlotIcon({ slot }: { slot: string }) {
  const Icon = slot.includes("Weapon")
    ? Swords
    : slot === "Helmet"
      ? Crown
      : slot === "Body Armour"
        ? Shirt
        : slot === "Gloves"
          ? Hand
          : slot === "Boots"
            ? Footprints
            : slot.includes("Flask")
              ? FlaskConical
              : slot.includes("Ring")
                ? Circle
                : slot.includes("Coin")
                  ? Coins
                  : slot.includes("Charm") ||
                      slot === "Amulet" ||
                      slot === "Jewel"
                    ? Gem
                    : Shield
  return <Icon aria-hidden="true" />
}
export function ItemArtwork({
  details,
  slot,
}: {
  details: EquipmentDetails
  slot: string
}) {
  const [failed, setFailed] = useState(false)
  return details.artwork?.image && !failed ? (
    <img
      src={details.artwork.image}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      width={details.artwork.width * 64}
      height={details.artwork.height * 64}
    />
  ) : (
    <span className="flex flex-col items-center justify-center gap-2 text-center font-display text-2xs text-(--item-color) max-sm:[&_span]:text-micro max-sm:[&_span]:wrap-anywhere [&>svg]:size-7 [&>svg]:opacity-65 max-sm:[&>svg]:size-5">
      <SlotIcon slot={slot} />
      <span>{details.name}</span>
    </span>
  )
}
