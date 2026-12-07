package br.com.luizcode.agenda.identity;

import br.com.luizcode.agenda.shared.BusinessException;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReceptionAccessService {
    public record Invite(@NotBlank @Size(max=100) String name, @NotBlank @Email @Size(max=180) String email) {
        public Invite {
            if (name != null) name = name.strip();
            if (email != null) email = email.strip().toLowerCase(Locale.ROOT);
        }
    }
    public record Issued(UUID id, String token) {
        @Override public String toString() { return "Issued[protected]"; }
    }
    public record Entry(UUID id, String name, String email, boolean pending, int version) {}
    public record Preview(String professionalName, String email, String businessName) {}
    private record Invitation(UUID id, UUID businessId, Preview person) {}
    private record Existing(UUID id, UUID business, String role, boolean enabled) {}

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final PasswordEncoder passwords;
    public ReceptionAccessService(JdbcTemplate jdbc, Clock clock, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.clock = clock;
        this.passwords = passwords;
    }
    private OffsetDateTime now() { return clock.instant().atOffset(ZoneOffset.UTC); }
    private void lockBusiness(UUID business) {
        jdbc.queryForObject("select id from business where id=? for update", UUID.class, business);
    }

    public List<Entry> list(UUID business) {
        return jdbc.query("""
            select id,display_name as name,email,false as pending,credentials_version from app_user
            where business_id=? and role='RECEPTION' and enabled=true
            union all
            select id,name,email,true,0 from reception_invite where business_id=? and expires_at>?
            order by name,email
            """, (r,n) -> new Entry(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getBoolean(4),r.getInt(5)),
            business,business,now());
    }

    private Optional<Existing> eligible(UUID business, String email) {
        var existing = jdbc.query("select id,business_id,role,enabled from app_user where email=? for update",
            (r,n) -> new Existing(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),r.getBoolean(4)),
            email).stream().findFirst();
        if (existing.isPresent()) {
            var account = existing.get();
            if (!business.equals(account.business()) || !"RECEPTION".equals(account.role()) || account.enabled())
                throw unavailable();
        }
        return existing;
    }

    @Transactional
    public Issued invite(UUID business, Invite request) {
        if (request.email().endsWith("@demo.agendaclara.dev")) throw BusinessException.invalid("Use um endereço individual.");
        lockBusiness(business);
        eligible(business,request.email());
        jdbc.update("delete from reception_invite where business_id=? and expires_at<=?",business,now());
        UUID id = UUID.randomUUID();
        String token = SecretTokens.create();
        var expires = now().plusHours(24).truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        try {
            jdbc.update("insert into reception_invite(id,business_id,name,email,digest,expires_at) values(?,?,?,?,?,?)",
                id,business,request.name(),request.email(),SecretTokens.digest(token),expires);
        } catch (DuplicateKeyException ex) {
            throw BusinessException.conflict("Já existe um convite para este e-mail. Cancele-o para gerar outro.");
        }
        return new Issued(id,token);
    }

    private Invitation lookup(String token) {
        return jdbc.query("""
            select i.id,i.business_id,i.name,i.email,b.name from reception_invite i
            join business b on b.id=i.business_id where i.digest=? and i.expires_at>?
            """, (r,n) -> new Invitation(r.getObject(1,UUID.class),r.getObject(2,UUID.class),
                new Preview(r.getString(3),r.getString(4),r.getString(5))), SecretTokens.digest(token),now())
            .stream().findFirst().orElseThrow(() -> BusinessException.invalid("Convite inválido, expirado ou já utilizado."));
    }
    public Preview preview(String token) { return lookup(token).person(); }

    @Transactional
    public void accept(ProfessionalAccessService.Accept request) {
        PasswordPolicy.validate(request.password());
        lockBusiness(lookup(request.token()).businessId());
        var invitation = lookup(request.token());
        var person = invitation.person();
        var existing = eligible(invitation.businessId(),person.email());
        String hash = passwords.encode(request.password());
        if (jdbc.update("delete from reception_invite where id=? and expires_at>?",invitation.id(),now()) != 1)
            throw BusinessException.invalid("O convite venceu. Solicite outro ao responsável.");
        if (existing.isPresent()) {
            jdbc.update("""
                update app_user set enabled=true,display_name=?,password_hash=?,credentials_version=credentials_version+1
                where id=? and business_id=? and role='RECEPTION'
                """,person.professionalName(),hash,existing.get().id(),invitation.businessId());
        } else {
            try {
                jdbc.update("insert into app_user(id,business_id,email,display_name,password_hash,role) values(?,?,?,?,?,'RECEPTION')",
                    UUID.randomUUID(),invitation.businessId(),person.email(),person.professionalName(),hash);
            } catch (DuplicateKeyException ex) { throw unavailable(); }
        }
    }
    @Transactional
    public void cancel(UUID business, UUID id) {
        lockBusiness(business);
        if (jdbc.update("delete from reception_invite where id=? and business_id=?", id,business) != 1)
            throw BusinessException.conflict("O convite mudou. Atualize os acessos.");
    }
    @Transactional
    public void revoke(UUID business, UUID id, int version) {
        lockBusiness(business);
        int changed = jdbc.update("""
            update app_user set enabled=false,credentials_version=credentials_version+1
            where id=? and business_id=? and role='RECEPTION' and enabled=true and credentials_version=?
            """,id,business,version);
        if (changed != 1) throw BusinessException.conflict("O acesso mudou. Atualize os acessos.");
    }
    private static BusinessException unavailable() { return BusinessException.conflict("E-mail indisponível para este acesso."); }
}
