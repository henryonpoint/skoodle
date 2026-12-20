import { env } from "cloudflare:workers"
import { rooms } from "../../../worker/rooms"
export async function POST(request:Request){
 if(!env.DB)return Response.json({error:"Rooms are offline."},{status:503})
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return new Response(null,{status:415})
 return rooms(request,env.DB)
}
