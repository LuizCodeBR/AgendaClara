ALTER TABLE app_user DROP CONSTRAINT user_role_link;
ALTER TABLE app_user ADD CONSTRAINT user_role_link CHECK (
    (role IN ('OWNER','RECEPTION') AND professional_id IS NULL)
    OR (role='PROFESSIONAL' AND professional_id IS NOT NULL)
);
CREATE TABLE reception_invite (
    id UUID PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES business(id),
    email VARCHAR(180) NOT NULL,
    name VARCHAR(100) NOT NULL,
    digest VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE (business_id, email)
);
