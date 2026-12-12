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
    "/api/v1/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Projects */
        get: operations["list_projects_api_v1_projects_get"];
        put?: never;
        /** Create Project */
        post: operations["create_project_api_v1_projects_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Project */
        get: operations["get_project_api_v1_projects__project_id__get"];
        /** Update Project */
        put: operations["update_project_api_v1_projects__project_id__put"];
        post?: never;
        /** Delete Project */
        delete: operations["delete_project_api_v1_projects__project_id__delete"];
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
            /** @default VARCHAR */
            dataType?: components["schemas"]["DataType"];
            /**
             * Derivationdescription
             * @default null
             */
            derivationDescription?: string | null;
            /**
             * Foreignkeyattributeid
             * @default null
             */
            foreignKeyAttributeId?: string | null;
            /**
             * Foreignkeyentityid
             * @default null
             */
            foreignKeyEntityId?: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** @default none */
            keyStatus?: components["schemas"]["KeyStatus"];
            /** @default simple */
            kind?: components["schemas"]["AttributeKind"];
            /**
             * Length
             * @default null
             */
            length?: number | null;
            /** Name */
            name: string;
            /**
             * Parentid
             * @default null
             */
            parentId?: string | null;
            /**
             * Precision
             * @default null
             */
            precision?: number | null;
            /**
             * Scale
             * @default null
             */
            scale?: number | null;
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
        /** CardinalityLabelLayout */
        CardinalityLabelLayout: {
            bounds: components["schemas"]["LayoutBounds"];
            /** Endpointindex */
            endpointIndex: number;
            /**
             * Relationshipid
             * Format: uuid
             */
            relationshipId: string;
            /**
             * Zindex
             * @default 0
             */
            zIndex?: number;
        };
        /** ConnectorRoute */
        ConnectorRoute: {
            /** Points */
            points: components["schemas"]["LayoutPoint"][];
            /** Source */
            source: components["schemas"]["ElementReference"] | components["schemas"]["RelationshipEndpointReference"];
            /** @default null */
            sourceAnchor?: components["schemas"]["LayoutAnchor"] | null;
            /** Target */
            target: components["schemas"]["ElementReference"] | components["schemas"]["RelationshipEndpointReference"];
            /** @default null */
            targetAnchor?: components["schemas"]["LayoutAnchor"] | null;
        };
        /**
         * DataType
         * @enum {string}
         */
        DataType: "VARCHAR" | "CHAR" | "INT" | "BIGINT" | "SMALLINT" | "DECIMAL" | "FLOAT" | "DOUBLE" | "DATE" | "TIME" | "DATETIME" | "TIMESTAMP" | "BOOLEAN" | "EMAIL" | "TEXT" | "INTEGER" | "REAL" | "BLOB" | "NUMERIC";
        /** ElementLayout */
        ElementLayout: {
            /** @default null */
            bounds?: components["schemas"]["LayoutBounds"] | null;
            /**
             * Elementid
             * Format: uuid
             */
            elementId: string;
            /**
             * Zindex
             * @default 0
             */
            zIndex?: number;
        };
        /** ElementReference */
        ElementReference: {
            /**
             * Elementid
             * Format: uuid
             */
            elementId: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            refKind: "element";
        };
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
            kind?: components["schemas"]["EntityKind"];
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
            appName?: string;
            /**
             * Appversion
             * @default 0.1.0
             */
            appVersion?: string;
            /**
             * Backendversion
             * @default 0.1.0
             */
            backendVersion?: string;
            /**
             * Layoutversion
             * @default 1
             */
            layoutVersion?: number;
            /** Pythonversion */
            pythonVersion: string;
            /**
             * Schemaversion
             * @default 1
             */
            schemaVersion?: number;
            /**
             * Status
             * @default ok
             * @constant
             */
            status?: "ok";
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
        KeyStatus: "none" | "primary" | "partial" | "foreign" | "unique";
        /** LayoutAnchor */
        LayoutAnchor: {
            /**
             * Offset
             * @default 0.5
             */
            offset?: number;
            /**
             * Side
             * @enum {string}
             */
            side: "top" | "right" | "bottom" | "left";
        };
        /** LayoutBounds */
        LayoutBounds: {
            /** Height */
            height: number;
            /** Width */
            width: number;
            /** X */
            x: number;
            /** Y */
            y: number;
        };
        /** LayoutDocument */
        LayoutDocument: {
            /** Attributes */
            attributes?: components["schemas"]["ElementLayout"][];
            /** Cardinalitylabels */
            cardinalityLabels?: components["schemas"]["CardinalityLabelLayout"][];
            /** Connectors */
            connectors?: components["schemas"]["ConnectorRoute"][];
            /** Entities */
            entities?: components["schemas"]["ElementLayout"][];
            /** Groups */
            groups?: components["schemas"]["LayoutGroup"][];
            /** Layoutversion */
            layoutVersion: number;
            /** Lockedelementids */
            lockedElementIds?: string[];
            /** Relationships */
            relationships?: components["schemas"]["RelationshipLayout"][];
            /**
             * Schemadocumentid
             * Format: uuid
             */
            schemaDocumentId: string;
            viewport: components["schemas"]["LayoutViewport"];
        };
        /** LayoutGroup */
        LayoutGroup: {
            /**
             * Groupid
             * Format: uuid
             */
            groupId: string;
            /** Memberids */
            memberIds: string[];
        };
        /** LayoutPoint */
        LayoutPoint: {
            /** X */
            x: number;
            /** Y */
            y: number;
        };
        /** LayoutSize */
        LayoutSize: {
            /** Height */
            height: number;
            /** Width */
            width: number;
        };
        /** LayoutViewport */
        LayoutViewport: {
            /** Panx */
            panX: number;
            /** Pany */
            panY: number;
            /** Zoom */
            zoom: number;
        };
        /**
         * Participation
         * @enum {string}
         */
        Participation: "optional" | "mandatory";
        /** ProjectCreateRequest */
        ProjectCreateRequest: {
            /**
             * Description
             * @default
             */
            description?: string;
            layout: components["schemas"]["LayoutDocument"];
            /** Name */
            name: string;
            schema: components["schemas"]["SchemaDocument"];
        };
        /** ProjectDeleteRequest */
        ProjectDeleteRequest: {
            /** Expectedrevision */
            expectedRevision: number;
        };
        /** ProjectRecord */
        ProjectRecord: {
            /**
             * Createdat
             * Format: date-time
             */
            createdAt: string;
            /** Description */
            description: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            layout: components["schemas"]["LayoutDocument"];
            /** Name */
            name: string;
            /** Revision */
            revision: number;
            schema: components["schemas"]["SchemaDocument"];
            /**
             * Updatedat
             * Format: date-time
             */
            updatedAt: string;
        };
        /** ProjectSummary */
        ProjectSummary: {
            /**
             * Createdat
             * Format: date-time
             */
            createdAt: string;
            /** Description */
            description: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Revision */
            revision: number;
            /**
             * Updatedat
             * Format: date-time
             */
            updatedAt: string;
        };
        /** ProjectUpdateRequest */
        ProjectUpdateRequest: {
            /**
             * Description
             * @default
             */
            description?: string;
            /** Expectedrevision */
            expectedRevision: number;
            layout: components["schemas"]["LayoutDocument"];
            /** Name */
            name: string;
            schema: components["schemas"]["SchemaDocument"];
        };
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
            identifying?: boolean;
            /** Name */
            name: string;
        };
        /** RelationshipEndpoint */
        RelationshipEndpoint: {
            /** @default 1 */
            cardinality?: components["schemas"]["Cardinality"];
            /**
             * Entityid
             * Format: uuid
             */
            entityId: string;
            /** @default optional */
            participation?: components["schemas"]["Participation"];
            /**
             * Rolelabel
             * @default null
             */
            roleLabel?: string | null;
        };
        /** RelationshipEndpointReference */
        RelationshipEndpointReference: {
            /** Endpointindex */
            endpointIndex: number;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            refKind: "relationshipEndpoint";
            /**
             * Relationshipid
             * Format: uuid
             */
            relationshipId: string;
        };
        /** RelationshipLayout */
        RelationshipLayout: {
            bounds: components["schemas"]["LayoutBounds"];
            /**
             * Elementid
             * Format: uuid
             */
            elementId: string;
            /**
             * Zindex
             * @default 0
             */
            zIndex?: number;
        };
        /** SchemaDocument */
        SchemaDocument: {
            /**
             * Description
             * @default
             */
            description?: string;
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
            schemaVersion?: number;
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
            errorCount?: number;
            /**
             * Isvalid
             * @default true
             */
            isValid?: boolean;
            /** Issues */
            issues?: components["schemas"]["ValidationIssue"][];
            /** Schemaversion */
            schemaVersion: number;
            /**
             * Warningcount
             * @default 0
             */
            warningCount?: number;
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
    list_projects_api_v1_projects_get: {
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
                    "application/json": components["schemas"]["ProjectSummary"][];
                };
            };
        };
    };
    create_project_api_v1_projects_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProjectCreateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectRecord"];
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
    get_project_api_v1_projects__project_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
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
                    "application/json": components["schemas"]["ProjectRecord"];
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
    update_project_api_v1_projects__project_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProjectUpdateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectRecord"];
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
    delete_project_api_v1_projects__project_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProjectDeleteRequest"];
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
