using BarberBook.Api.Features.Auth;

namespace BarberBook.Tests;

public class AuthValidatorTests
{
    private readonly RegisterRequestValidator _validator = new();

    private static RegisterRequest Valid() =>
        new("Petar", "Petrović", "petar@example.com", "+381 64 123 4567", "Lozinka123");

    [Fact]
    public void Valid_request_passes() =>
        Assert.True(_validator.Validate(Valid()).IsValid);

    [Theory]
    [InlineData("kratka1")]       // manje od 8
    [InlineData("samoslova")]     // bez cifre
    [InlineData("12345678")]      // bez slova
    [InlineData("")]
    public void Weak_password_fails_with_single_message(string password)
    {
        var result = _validator.Validate(Valid() with { Password = password });

        Assert.False(result.IsValid);
        Assert.Single(result.Errors, e => e.PropertyName == nameof(RegisterRequest.Password));
    }

    [Theory]
    [InlineData("nije-email")]
    [InlineData("")]
    public void Invalid_email_fails(string email) =>
        Assert.False(_validator.Validate(Valid() with { Email = email }).IsValid);

    [Theory]
    [InlineData("abc")]
    [InlineData("123")]
    [InlineData("")]
    public void Invalid_phone_fails(string phone) =>
        Assert.False(_validator.Validate(Valid() with { Phone = phone }).IsValid);

    [Fact]
    public void Missing_fields_report_serbian_messages()
    {
        var result = _validator.Validate(new RegisterRequest("", "", "", "", ""));

        Assert.Equal(5, result.Errors.Count);
        Assert.Contains(result.Errors, e => e.ErrorMessage == "Ime je obavezno.");
    }
}
