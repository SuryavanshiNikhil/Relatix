export interface paths {
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Sidecar readiness */
        get: operations["health_api_v1_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** Attribute */
        Attribute: {
            /** @default TEXT */
            dataType: components["schemas"]["SQLiteAffinity"];
            /**
             * Derivationdescription
             * @default null
             */
            derivationDescription: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** @default none */
            keyStatus: components["schemas"]["KeyStatus"];
            /** @default simple */
            kind: components["schemas"]["AttributeKind"];
            /** Name */
            name: string;
            /**
             * Parentid
             * @default null
             */
            parentId: string | null;
        };
        /**
         * AttributeKind
         * @enum {string}
         */
        AttributeKind: "simple" | "composite" | "multivalued" | "derived";
        /**
         * Cardinality
         * @enum {string}
         */
        Cardinality: "1" | "M";
        /** Entity */
        Entity: {
            /** Attributes */
            attributes?: components["schemas"]["Attribute"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** @default strong */
            kind: components["schemas"]["EntityKind"];
            /** Name */
            name: string;
        };
        /**
         * EntityKind
         * @enum {string}
         */
        EntityKind: "strong" | "weak";
        /** HealthResponse */
        HealthResponse: {
            /**
             * Appname
             * @default Relatix
             */
            appName: string;
            /**
             * Appversion
             * @default 0.1.0
             */
            appVersion: string;
            /**
             * Backendversion
             * @default 0.1.0
             */
            backendVersion: string;
            /**
             * Layoutversion
             * @default 1
             */
            layoutVersion: number;
            /** Pythonversion */
            pythonVersion: string;
            /**
             * Schemaversion
             * @default 1
             */
            schemaVersion: number;
            /**
             * Status
             * @default ok
             * @constant
             */
            status: "ok";
        };
        /**
         * KeyStatus
         * @enum {string}
         */
        KeyStatus: "none" | "primary" | "partial";
        /**
         * Participation
         * @enum {string}
         */
        Participation: "optional" | "mandatory";
        /** Relationship */
        Relationship: {
            /** Attributes */
            attributes?: components["schemas"]["Attribute"][];
            /** Endpoints */
            endpoints?: components["schemas"]["RelationshipEndpoint"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Identifying
             * @default false
             */
            identifying: boolean;
            /** Name */
            name: string;
        };
        /** RelationshipEndpoint */
        RelationshipEndpoint: {
            /** @default 1 */
            cardinality: components["schemas"]["Cardinality"];
            /**
             * Entityid
             * Format: uuid
             */
            entityId: string;
            /** @default optional */
            participation: components["schemas"]["Participation"];
            /**
             * Rolelabel
             * @default null
             */
            roleLabel: string | null;
        };
        /**
         * SQLiteAffinity
         * @enum {string}
         */
        SQLiteAffinity: "TEXT" | "INTEGER" | "REAL" | "BLOB" | "NUMERIC";
        /** SchemaDocument */
        SchemaDocument: {
            /**
             * Description
             * @default
             */
            description: string;
            /**
             * Documentid
             * Format: uuid
             */
            documentId: string;
            /** Entities */
            entities?: components["schemas"]["Entity"][];
            /** Name */
            name: string;
            /** Relationships */
            relationships?: components["schemas"]["Relationship"][];
            /**
             * Schemaversion
             * @default 1
             */
            schemaVersion: number;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    health_api_v1_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
}
