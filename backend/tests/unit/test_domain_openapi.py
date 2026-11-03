from relatix_backend.main import create_app


def test_openapi_contains_canonical_domain_schemas_without_new_routes() -> None:
    schema = create_app().openapi()
    components = schema["components"]["schemas"]

    assert {
        "Attribute",
        "Entity",
        "Relationship",
        "RelationshipEndpoint",
        "SchemaDocument",
    } <= components.keys()
    assert set(schema["paths"]) == {
        "/api/v1/health",
        "/api/v1/validate",
        "/api/v1/sql/generate",
    }
    assert components["SchemaDocument"]["properties"]["schemaVersion"]["default"] == 1
