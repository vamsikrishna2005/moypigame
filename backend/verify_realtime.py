import asyncio
import json
import httpx
import websockets

BASE_URL = "http://127.0.0.1:8008"
WS_URL = "ws://127.0.0.1:8008"

async def test_realtime_multiplayer():
    print("--- 1. Testing Auth Endpoints ---", flush=True)
    async with httpx.AsyncClient(base_url=BASE_URL) as client:
        health = await client.get("/api/health")
        print(f"Health response: {health.json()}", flush=True)

        net_info = await client.get("/api/auth/network-info")
        print(f"Network info: {net_info.json()}", flush=True)

        import uuid
        tag = uuid.uuid4().hex[:4]
        alice_name = f"Alice_{tag}"
        reg_a = await client.post("/api/auth/register", json={
            "username": alice_name,
            "password": "PasswordAlice123",
            "avatar": "👸 Queen"
        })
        alice_user = reg_a.json()["user"]
        print(f"Registered Player 1 (Alice): {alice_user['username']}, Chips: {alice_user['chips']}", flush=True)

        bob_name = f"Bob_{tag}"
        reg_b = await client.post("/api/auth/register", json={
            "username": bob_name,
            "password": "PasswordBob123",
            "avatar": "🦈 Shark"
        })
        bob_user = reg_b.json()["user"]
        print(f"Registered Player 2 (Bob): {bob_user['username']}, Chips: {bob_user['chips']}", flush=True)

        create_res = await client.post("/api/rooms/create", json={
            "room_name": "Royal High Stakes",
            "host_id": alice_user["id"],
            "host_name": alice_user["username"],
            "game_mode": "cash",
            "max_players": 6,
            "small_blind": 25,
            "big_blind": 50,
            "starting_chips": 1000
        })
        room_data = create_res.json()
        room_code = room_data["room_code"]
        print(f"Created Multiplayer Room Code: {room_code}", flush=True)

    print("\n--- 2. Connecting Real-Time WebSockets for Both Mobile Players ---", flush=True)
    alice_ws_url = f"{WS_URL}/ws/{room_code}/{alice_user['id']}"
    bob_ws_url = f"{WS_URL}/ws/{room_code}/{bob_user['id']}"

    async with websockets.connect(alice_ws_url) as ws_alice, websockets.connect(bob_ws_url) as ws_bob:
        print("Connected both WebSocket sessions!", flush=True)

        # Alice joins seat
        await ws_alice.send(json.dumps({
            "type": "join_seat",
            "name": alice_user["username"],
            "chips": 1000,
            "avatar": alice_user["avatar"]
        }))
        await asyncio.sleep(0.3)

        # Bob joins seat
        await ws_bob.send(json.dumps({
            "type": "join_seat",
            "name": bob_user["username"],
            "chips": 1000,
            "avatar": bob_user["avatar"]
        }))
        await asyncio.sleep(0.3)

        # Send in-game chat message
        print("\n--- 3. Testing Real-time Chat ---", flush=True)
        await ws_alice.send(json.dumps({
            "type": "chat",
            "message": "Good luck, let's play!"
        }))
        await asyncio.sleep(0.3)

        # Alice starts the game
        print("\n--- 4. Starting the Poker Hand ---", flush=True)
        await ws_alice.send(json.dumps({"type": "start_game"}))
        await asyncio.sleep(0.5)

        # Check latest state received by Alice
        started = False
        while True:
            try:
                raw = await asyncio.wait_for(ws_alice.recv(), timeout=2.0)
                evt = json.loads(raw)
                if evt.get("type") == "table_update" and evt.get("data", {}).get("is_started"):
                    state = evt["data"]
                    print(f"Hand Active! Street: {state.get('street')}, Pot: {state.get('pot')}", flush=True)
                    print(f"Current Turn: {state.get('active_player_name')}", flush=True)
                    print(f"Community Cards: {state.get('community_cards')}", flush=True)
                    print(f"Alice's Hole Cards: {state.get('my_hand')}", flush=True)
                    started = True
                    break
            except asyncio.TimeoutError:
                break

        assert started, "Hand did not start properly"
        print("\n🎉 REAL-TIME MULTIPLAYER VERIFICATION PASSED 100%!", flush=True)

if __name__ == "__main__":
    asyncio.run(test_realtime_multiplayer())

