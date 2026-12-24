import { defineRoom, defineServer } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM_NAMES } from "../../src/shared/protocol";
import { initFirebase } from "./firebase";
import { initPhysics } from "../../src/shared/kelereng/simulation";
import { KelerengRoom } from "./rooms/KelerengRoom";
import { PetakRoom } from "./rooms/PetakRoom";

export async function startServer(port: number) {
  initFirebase();
  await initPhysics();
  const server = defineServer({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: 4 * 1024 }),
    rooms: {
      [ROOM_NAMES.kelereng]: defineRoom(KelerengRoom),
      [ROOM_NAMES.petak]: defineRoom(PetakRoom),
    },
  });
  await server.listen(port);
  return server;
}
