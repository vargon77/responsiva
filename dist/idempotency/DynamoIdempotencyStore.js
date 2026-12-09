import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { config } from "../config.js";
export class DynamoIdempotencyStore {
    table;
    client = new DynamoDBClient({ region: config.AWS_REGION });
    constructor(table) {
        this.table = table;
    }
    async tryAcquire(messageSid) {
        const ttl = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
        try {
            await this.client.send(new PutItemCommand({
                TableName: this.table,
                Item: {
                    pk: { S: `MSG#${messageSid}` },
                    ttl: { N: String(ttl) }
                },
                ConditionExpression: "attribute_not_exists(pk)"
            }));
            return true;
        }
        catch (err) {
            if (err.name === "ConditionalCheckFailedException") {
                return false;
            }
            throw err;
        }
    }
}
