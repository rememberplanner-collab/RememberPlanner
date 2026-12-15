package com.plannerdavida.plannerdavida.service;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.enabled:false}")
    private boolean enabled;

    @Value("${app.mail.from:rememberplanner@gmail.com}")
    private String from;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendAccountCreated(String name, String email) {
        sendWelcomeEmail(name, email);
    }

    public boolean sendVerificationCode(String name, String email, String code) {
        if (!enabled) {
            log.info("E-mail de verificação desativado. Destinatário: {}", email);
            return false;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");

            helper.setFrom(from);
            helper.setTo(email);
            helper.setSubject("Seu código de confirmação da Rê.Member 💚");

            String safeName = name == null || name.isBlank() ? "Olá" : name.trim();

            helper.setText("""
                    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#334044;line-height:1.6">
                      <h2 style="color:#527b68">Confirme seu e-mail 💚</h2>
                      <p>Olá, %s!</p>
                      <p>Para confirmar seu cadastro na <strong>Rê.Member</strong>, digite este código no aplicativo:</p>
                      <div style="font-size:32px;font-weight:bold;letter-spacing:8px;text-align:center;margin:28px 0;color:#527b68">%s</div>
                      <p>Este código é válido por <strong>10 minutos</strong>.</p>
                      <p>Se você não solicitou este cadastro, pode ignorar este e-mail.</p>
                      <p style="margin-top:28px">Até lá,<br><strong>Equipe Rê.Member</strong></p>
                    </div>
                    """.formatted(escapeHtml(safeName), escapeHtml(code)), true);

            mailSender.send(message);
            log.info("E-mail de verificação enviado para {}", email);
            return true;
        } catch (Exception ex) {
            log.error("Não foi possível enviar o e-mail de verificação para {}", email, ex);
            return false;
        }
    }

    public boolean sendWelcomeEmail(String name, String email) {
        if (!enabled) {
            log.info("E-mail de boas-vindas desativado. Destinatário: {}", email);
            return false;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");

            helper.setFrom(from);
            helper.setTo(email);
            helper.setSubject("Boas-vindas à Rê.Member 💚");

            String safeName = name == null || name.isBlank() ? "Olá" : name.trim();

            helper.setText("""
                    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#334044;line-height:1.6">
                      <h2 style="color:#527b68">Boas-vindas à Rê.Member 💚</h2>
                      <p>Olá, %s!</p>
                      <p>É um prazer ter você com a gente.</p>
                      <p>Sua conta na <strong>Rê.Member</strong> foi criada e seu e-mail foi confirmado com sucesso.</p>
                      <p>Agora você já pode acessar seu planner e começar a organizar sua rotina, seus hábitos, suas metas e seus compromissos.</p>
                      <p style="margin-top:28px">Até lá,<br><strong>Equipe Rê.Member</strong></p>
                    </div>
                    """.formatted(escapeHtml(safeName)), true);

            mailSender.send(message);
            log.info("E-mail de boas-vindas enviado para {}", email);
            return true;
        } catch (Exception ex) {
            log.error("Não foi possível enviar o e-mail de boas-vindas para {}", email, ex);
            return false;
        }
    }

    private String escapeHtml(String value) {
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
