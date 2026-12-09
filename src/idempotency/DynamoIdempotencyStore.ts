import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { config } from "../config.js";
import type { IdempotencyStore } from "./IdempotencyStore.js";

export class DynamoIdempotencyStore implements IdempotencyStore {
  private client = new DynamoDBClient({ region: config.AWS_REGION });
  constructor(private table: string) {}

  async tryAcquire(messageSid: string): Promise<boolean> {
    const ttl = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: {
            pk: { S: `MSG#${messageSid}` },
            ttl: { N: String(ttl) }
          },
          ConditionExpression: "attribute_not_exists(pk)"
        })
      );
      return true;
    } catch (err: unknown) {
      if ((err as { name?: string }).name === "ConditionalCheckFailedException") {
        return false;
      }
      throw err;
    }
  }
}