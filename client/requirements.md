## Packages
framer-motion | Complex animations for game show effects
canvas-confetti | Celebration effects for winning
lucide-react | Icons
clsx | Utility for conditional classes
tailwind-merge | Utility for merging tailwind classes

## Notes
The app uses a strict "Who Wants to Be a Millionaire" aesthetic.
Primary language is Arabic (RTL).
Game data is imported from shared/data.ts (simulated for now since user didn't provide file content, I will create a mock in the hook or a separate file if needed, but for this context I'll mock it in a utils file since I can't write to shared/).
Actually, the prompt says "ensure all logic and data (questions) are bundled...". I will create a `client/src/lib/data.ts` to house the questions since I cannot write to `shared/` in this turn.
