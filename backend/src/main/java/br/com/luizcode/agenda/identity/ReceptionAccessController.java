package br.com.luizcode.agenda.identity;

import br.com.luizcode.agenda.shared.BusinessException;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReceptionAccessController {
    private final ReceptionAccessService access;
    public ReceptionAccessController(ReceptionAccessService access) { this.access = access; }

    static void checkAccount(AgendaUser user, UUID expected) {
        if (!user.id().equals(expected))
            throw new BusinessException(HttpStatus.PRECONDITION_FAILED,"A conta ativa mudou. Entre novamente.");
    }
    @GetMapping("/api/admin/reception-access")
    List<ReceptionAccessService.Entry> list(@AuthenticationPrincipal AgendaUser user, @RequestHeader("X-Agenda-Account") UUID expected) {
        checkAccount(user,expected);
        return access.list(user.businessId());
    }
    @PostMapping("/api/admin/reception-access/invite")
    ReceptionAccessService.Issued invite(@AuthenticationPrincipal AgendaUser user,@RequestHeader("X-Agenda-Account") UUID expected,
            @Valid @RequestBody ReceptionAccessService.Invite request) {
        checkAccount(user,expected);
        return access.invite(user.businessId(),request);
    }
    @DeleteMapping("/api/admin/reception-access/invitations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@AuthenticationPrincipal AgendaUser user,@RequestHeader("X-Agenda-Account") UUID expected,@PathVariable UUID id) {
        checkAccount(user,expected);
        access.cancel(user.businessId(),id);
    }
    @PostMapping("/api/admin/reception-access/{id}/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(@AuthenticationPrincipal AgendaUser user,@RequestHeader("X-Agenda-Account") UUID expected,
            @PathVariable UUID id,@Valid @RequestBody ProfessionalAccessService.Version request) {
        checkAccount(user,expected);
        access.revoke(user.businessId(),id,request.version());
    }
    @PostMapping("/api/auth/reception-invitations/preview")
    ReceptionAccessService.Preview preview(@Valid @RequestBody ProfessionalAccessService.Token request) {
        return access.preview(request.token());
    }
    @PostMapping("/api/auth/reception-invitations/accept")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void accept(@AuthenticationPrincipal AgendaUser user,@Valid @RequestBody ProfessionalAccessService.Accept request) {
        if (user != null) throw BusinessException.conflict("Saia da conta atual antes de ativar outro acesso.");
        access.accept(request);
    }
}
