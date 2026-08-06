# Sweet Checkers Connect

Copy and Paste this into Lovable:

"Build a modern, cute, and visually stunning 8x8 Draughts/Checkers game web app designed specifically for a 2-Player Private Online Game using Supabase. (NO AI OPPONENT, NO BOT PLAYERS).

1. UI/UX & Cute Aesthetic

Design Concept: A warm, romantic, and modern aesthetic. Use smooth pastel colors with subtle glowing effects (e.g., Soft Rose/Gold for Player 1, Royal Violet/Cyan for Player 2).

Game Board: Elegant 8x8 checkerboard with glassmorphism design, rounded corners, inner shadows, and subtle hover animations on valid squares.

Game Pieces: Beautiful 3D-styled SVG pieces with smooth shadows. King pieces get a glowing crown badge.

Animations: Smooth piece sliding transitions, jump-capture animations, king promotion popups, and floating heart/star confetti when winning.

Dashboard: Top HUD showing both player avatars/names, turn status ('Your Turn' / 'Her Turn'), a friendly match score counter (e.g., You: 3 | Her: 2), and a shareable room code.

2. Game Logic & Rules

Standard 8x8 Checkers rules:

12 pieces per player on dark squares.

Regular pieces move diagonally forward 1 step.

Capturing/jumping over opponent pieces diagonally (supports multi-jumps and forced jump logic).

King Promotion: Reaching the opponent's back row turns the piece into a King (can move/jump backward and forward).

Highlight valid moves with gentle glowing dots when a piece is clicked.

Game end modal showing who won with a 'Play Again' button to reset the board immediately.

3. Simple Real-Time Multiplayer (Supabase)

Private Room System:

Main menu only has two options: 'Create Private Room' or 'Join Room with Code'.

Generating a simple 4-digit code or shareable invite link so Player 2 can join instantly.

Real-Time Sync:

Sync board moves, current turn, captured count, and board reset in real-time between both connected devices via Supabase Realtime.

Interactive Couple Features:

A quick emoji reaction panel during gameplay (e.g., ❤️, 🥺, 😂, 👑, 💖) that sends animated floating emojis across each other's screen in real-time.

4. Audio & Mobile Responsive

Satisfying sound effects for move, capture, king promotion, and victory (with a mute toggle).

Fully responsive layout optimized for mobile screens so it can be played comfortably on phones."

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cute-checkers-romance.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/27530c2c-8310-4a0f-9c81-ddebf6cc49b3).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
