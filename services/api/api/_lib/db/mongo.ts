import { MongoClient } from "mongodb";

// HELPERS
function Env(name:string): string {
    const v = process.env[name];
    if (!v) throw new Error(`Missing ${name}`)
    return v; 
}

const uri = Env("MONGODB_URI");
const dbName = Env("MONGODB_DB");

declare global {
    var _mongoClientPromise: Promise<MongoClient> | undefined;
    var _mongoIndexesEnsured: boolean | undefined; 
}

export async function getMongoClient() {
    if (!global._mongoClientPromise) {
        const client = new MongoClient(uri);
        global._mongoClientPromise = client.connect();
    }
    return await global._mongoClientPromise;
}

export async function getDb() {
   const client = await getMongoClient(); 
  return client.db(dbName)
}


