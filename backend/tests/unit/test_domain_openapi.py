from relatix_backend.main import create_app


def test_openapi_contains_canonical_domain_schemas_and_project_routes() -> None:
    schema = create_app().openapi()
    components = schema["components"]["schemas"]

    assert {
        "Attribute",
        "Entity",
        "LayoutDocument",
        "Relationship",
        "RelationshipEndpoint",
        "SchemaDocument",
    } <= components.keys()
    assert {
        "ConnectorRoute",
        "ElementReference",
        "RelationshipEndpointReference",
    } <= components.keys()
    assert {
        "ProjectCreateRequest",
        "ProjectUpdateRequest",
        "ProjectRecord",
        "ProjectSummary",
    } <= components.keys()
    assert set(schema["paths"]) == {
        "/api/v1/health",
        "/api/v1/projects",
        "/api/v1/projects/{project_id}",
        "/api/v1/validate",
        "/api/v1/sql/generate",
    }
    assert components["SchemaDocument"]["properties"]["schemaVersion"]["default"] == 1
