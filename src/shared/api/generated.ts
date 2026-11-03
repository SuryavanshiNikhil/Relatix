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
    "/api/v1/sql/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate SQLite SQL */
        post: operations["generate_api_v1_sql_generate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate a schema */
        post: operations["validate_api_v1_validate_post"];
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
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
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
         * IssueSeverity
         * @enum {string}
         */
        IssueSeverity: "error" | "warning";
        /** IssueTarget */
        IssueTarget: {
            /** Collection */
            collection?: string | null;
            /** Collectionindex */
            collectionIndex?: number | null;
            /** Endpointindex */
            endpointIndex?: number | null;
            /** Id */
            id?: string | null;
            kind: components["schemas"]["IssueTargetKind"];
            /** Ownerid */
            ownerId?: string | null;
            /** Ownerkind */
            ownerKind?: string | null;
        };
        /**
         * IssueTargetKind
         * @enum {string}
         */
        IssueTargetKind: "schema" | "entity" | "attribute" | "relationship" | "endpoint";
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
        /** ValidationError */
        ValidationError: {
            /** Context */
            ctx?: Record<string, never>;
            /** Input */
            input?: unknown;
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
        };
        /** ValidationIssue */
        ValidationIssue: {
            /** Code */
            code: string;
            /** Hint */
            hint?: string | null;
            /** Message */
            message: string;
            /** Relatedids */
            relatedIds?: string[];
            severity: components["schemas"]["IssueSeverity"];
            target: components["schemas"]["IssueTarget"];
        };
        /** ValidationReport */
        ValidationReport: {
            /**
             * Errorcount
             * @default 0
             */
            errorCount: number;
            /**
             * Isvalid
             * @default true
             */
            isValid: boolean;
            /** Issues */
            issues?: components["schemas"]["ValidationIssue"][];
            /** Schemaversion */
            schemaVersion: number;
            /**
             * Warningcount
             * @default 0
             */
            warningCount: number;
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
    generate_api_v1_sql_generate_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SchemaDocument"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    validate_api_v1_validate_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SchemaDocument"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ValidationReport"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
