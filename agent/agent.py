import os
import json
import sys
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli, llm
from livekit.agents.voice_assistant import VoiceAssistant
from livekit.plugins import openai, silero, deepgram
from dotenv import load_dotenv

load_dotenv()

with open("recipes.json") as f:
    RECIPES = json.load(f)

ROOM_NAME = "cooking-session"


class CookingAssistant(llm.FunctionContext):
    def __init__(self):
        super().__init__()
        self.recipes = RECIPES
        self.state = "choosing"
        self.current_recipe = None
        self.step = 0

    @llm.ai_callable()
    async def list_recipes(self) -> str:
        """User asks what recipes are available."""
        names = [r["title"] for r in self.recipes.values()]
        return f"I know: {', '.join(names)}. What are you in the mood for?"

    @llm.ai_callable()
    async def choose_recipe(self, recipe_name: str) -> str:
        """User picks a recipe. Match fuzzy, show ingredients, ask confirmation."""
        recipe = self._find_recipe(recipe_name)
        if not recipe:
            return f"Don't know '{recipe_name}'. Try: {', '.join(r['title'] for r in self.recipes.values())}"

        self.current_recipe = recipe
        self.state = "confirming_ingredients"
        ing = "\n- ".join(recipe["ingredients"])
        return f"{recipe['title']} — serves {recipe['serves']}, about {recipe['prep_minutes'] + recipe['cook_minutes']} minutes total.\n\nIngredients:\n- {ing}\n\nYou have all this? Say yes to start, or tell me what's missing."

    @llm.ai_callable()
    async def confirm_ingredients(self, user_response: str) -> str:
        """User confirms or notes missing ingredients."""
        if any(w in user_response.lower() for w in ["yes", "ready", "got it", "all good", "start", "yep", "ok"]):
            self.state = "cooking"
            self.step = 0
            return self._current_step_prompt()
        return f"No problem, adapt as you go. Say start when you want to begin."

    @llm.ai_callable()
    async def confirm_step(self, user_said: str) -> str:
        """User says they completed the current step."""
        if self.state != "cooking" or not self.current_recipe:
            return "Pick a recipe first."
        return self._handle_cooking_confirmation(user_said)

    @llm.ai_callable()
    async def repeat_step(self) -> str:
        """User asks to repeat the current step."""
        if self.state != "cooking" or not self.current_recipe:
            return "No active recipe."
        return self._current_step_prompt()

    def _find_recipe(self, name: str):
        name = name.lower().strip()
        for r in self.recipes.values():
            if name in r["title"].lower() or name in r["id"]:
                return r
        return None

    def _current_step_prompt(self) -> str:
        step = self.current_recipe["steps"][self.step]
        msg = f"Step {self.step + 1}: {step['instruction']}"
        if step["while_wait"]:
            msg += f" While you wait: {step['while_wait']}"
        msg += f" Say '{step['confirmation_cue']}' when you're there."
        return msg

    def _handle_cooking_confirmation(self, user_said: str) -> str:
        step = self.current_recipe["steps"][self.step]
        cue = step["confirmation_cue"].lower()
        said = user_said.lower()
        if any(w in said for w in [cue, "ready", "done", "ok", "yep", "next", "finished"]):
            self.step += 1
            if self.step >= len(self.current_recipe["steps"]):
                self.state = "choosing"
                self.current_recipe = None
                return "All done. Eat while it's hot. Want to cook something else?"
            return self._current_step_prompt()
        return f"Not quite — wait for '{step['confirmation_cue']}', then say ready."


async def entrypoint(ctx: JobContext):
    print(f"[ENTRYPOINT] Job received for room: {ctx.room.name}")
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    print(f"[ENTRYPOINT] Connected to room: {ctx.room.name}")

    assistant = CookingAssistant()

    openrouter_key = os.getenv("OPENROUTER_API_KEY")
    if not openrouter_key:
        raise ValueError("OPENROUTER_API_KEY not set")

    deepgram_key = os.getenv("DEEPGRAM_API_KEY")
    if not deepgram_key:
        raise ValueError("DEEPGRAM_API_KEY not set")

    voice_assistant = VoiceAssistant(
        vad=silero.VAD.load(),
        stt=deepgram.STT(),
        llm=openai.LLM(
            model="nvidia/nemotron-3.5-lightning:free",
            api_key=openrouter_key,
            base_url="https://openrouter.ai/api/v1",
        ),
        tts=deepgram.TTS(),
        fnc_ctx=assistant,
        chat_ctx=llm.ChatContext().append(
            role="system",
            text=f"""You are a cooking coach. Help the user pick a recipe, confirm ingredients, then guide them step by step.

Available recipes: {', '.join(r['title'] for r in RECIPES.values())}

Flow:
1. User says what they want to cook -> call choose_recipe
2. You read ingredients -> user confirms -> call confirm_ingredients
3. You give step 1 -> user completes -> call confirm_step
4. Repeat until done

Tools: choose_recipe, confirm_ingredients, confirm_step, repeat_step, list_recipes

Style: Warm, concise, one thing at a time. No markdown. Say 'Step 1:' not 'First step is:'.""",
        ),
    )

    voice_assistant.start(ctx.room)
    print("[ENTRYPOINT] Voice assistant started, saying greeting...")
    await voice_assistant.say(
        "Hello! I'm your cooking assistant. What would you like to cook today? I know chicken tikka masala, chicken stir-fry, spaghetti carbonara, dal tadka, and vegetable fried rice.",
        allow_interruptions=True,
    )
    print("[ENTRYPOINT] Greeting sent")

    # Shutdown when the last human participant leaves
    def has_human_participant() -> bool:
        for p in ctx.room.remote_participants.values():
            if p.kind != "agent":  # ParticipantKind.AGENT is string "agent"
                return True
        return False

    @ctx.room.on("participant_disconnected")
    def on_participant_disconnected(participant):
        print(f"[ENTRYPOINT] Participant disconnected: {participant.identity}, kind: {participant.kind}")
        # Give a moment for state to update, then check
        import asyncio
        asyncio.create_task(check_and_shutdown())

    async def check_and_shutdown():
        await asyncio.sleep(0.5)  # let room state settle
        if not has_human_participant():
            print("[ENTRYPOINT] No human participants left, shutting down agent")
            await voice_assistant.aclose()
            # Exit the job process
            os._exit(0)

    # Also handle initial case: if no human at start (shouldn't happen but safe)
    if not has_human_participant():
        print("[ENTRYPOINT] No human participant at start, will wait for one")


if __name__ == "__main__":
    # cli.run_app() requires a subcommand (dev/start).
    # Dockerfile uses: python agent.py start
    # Handle missing subcommand gracefully
    if len(sys.argv) < 2:
        sys.argv.append("start")
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))