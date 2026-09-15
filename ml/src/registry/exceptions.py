"""Registry exceptions — fail closed on integrity or contract violations."""


class RegistryError(Exception):
    """Base registry error."""


class RegistryNotFoundError(RegistryError):
    """Registry file or model entry not found."""


class RegistryIntegrityError(RegistryError):
    """Checksum or metadata integrity failure."""


class RegistrySecurityError(RegistryError):
    """Invalid model ID or path traversal attempt."""


class RegistryContractError(RegistryError):
    """Model contract mismatch."""
